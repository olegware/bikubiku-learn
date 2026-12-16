import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { parseText } from '../../shared/textformat';
import { sentenceAround } from '../../shared/anchor';
import { isNumberLike, normalizeWord, tokenAt, tokenize } from '../dict/tokenizer';
import { lookupToken, mainMeaning, type LookupResult, type ResultEntry } from '../dict/lookup';
import { lemmaCandidates } from '../dict/morph';
import { browserDict, isPrepared, prefetchText, prepareWords } from '../dict/store';
import { profileText } from '../dict/profile';
import { profileOutdated, saveProfile } from '../dict/useProfile';
import { StudentProfile } from '../components/LevelProfile';
import { ReadingSupport } from '../components/ReadingSupport';
import { J, jp, L, Say } from '../components/Bi';
import { tx } from '../lang';
import { Icon } from '../components/Icon';
import { Pic } from '../components/Pic';
import { speak } from './speech';
import { put } from '../api';
import { getSettings, onSettings, updateSettings, FONT_SIZES } from '../settings';
import { Bubble, ErrorBox, Loading } from '../components/Status';
import { t, tip } from '../i18n';
import { TextView, type Deco } from './TextView';
import { Popup, type PopupState } from './Popup';
import { SidePanel, type Tab } from './SidePanel';
import { CommentForm } from './CommentForm';
import { Tour } from './Tour';
import { flash, selectionRange, smooth, tokenElement } from './dom';
import { enqueue, flush, setSyncEvents, tempId } from './sync';
import type { Comment, Pin, TextData } from './types';

export interface ReaderData {
  text: TextData;
  pins: Pin[];
  comments: Comment[];
  state?: { scroll_pos: number } | null;
}

const HOVER_DELAY = 120;
const CLOSE_DELAY = 300;
const MAX_COMMENT = 500;
const DOUBLE_TAP_MS = 350;

export function Reader({
  load,
  readOnly = false,
  banner,
  backHref = '/',
  focusComment,
  savePosition = true,
  tools,
  canReply = false,
  canStoreProfile,
}: {
  load: () => Promise<ReaderData>;
  readOnly?: boolean;
  banner?: ComponentChildren;
  backHref?: string;
  focusComment?: number;
  savePosition?: boolean;
  /** Extra buttons for the toolbar, given the loaded text. */
  tools?: (text: TextData) => ComponentChildren;
  /** Instructor viewing a student's comments: allow replying. */
  canReply?: boolean;
  /** Whether this user may store the text's word-level summary (instructor, or the reading's owner). */
  canStoreProfile?: (text: TextData) => boolean;
}) {
  const [data, setData] = useState<ReaderData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!readOnly) await Promise.race([flush(), new Promise((r) => setTimeout(r, 1500))]);
      try {
        const d = await load();
        if (!cancelled) setData(d);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <main class="page">
        <ErrorBox message={error} />
        <a class="btn" href={backHref}>
          <J k="back" />
        </a>
      </main>
    );
  }
  if (!data) return <Loading />;
  return (
    <ReaderView
      data={data}
      readOnly={readOnly}
      banner={banner}
      backHref={backHref}
      focusComment={focusComment}
      savePosition={savePosition && !readOnly}
      tools={tools}
      canReply={canReply}
      canStoreProfile={canStoreProfile}
    />
  );
}

interface CommentButtonState {
  left: number;
  top: number;
  start: number;
  end: number;
  tooLong: boolean;
}

interface DraftState {
  start: number;
  end: number;
  left: number;
  top: number;
}

function ReaderView({
  data,
  readOnly,
  banner,
  backHref,
  focusComment,
  savePosition,
  tools,
  canReply,
  canStoreProfile,
}: {
  data: ReaderData;
  readOnly: boolean;
  banner?: ComponentChildren;
  backHref: string;
  focusComment?: number;
  savePosition: boolean;
  tools?: (text: TextData) => ComponentChildren;
  canReply: boolean;
  canStoreProfile?: (text: TextData) => boolean;
}) {
  const text = data.text;
  const parsed = useMemo(() => parseText(text.body), [text.body]);
  const tokens = useMemo(() => tokenize(parsed.plain), [parsed]);
  const plain = parsed.plain;

  const [pins, setPins] = useState<Pin[]>(data.pins);
  const [comments, setComments] = useState<Comment[]>(data.comments);
  const [settings, setSettingsState] = useState(getSettings());
  const [hoverOn, setHoverOn] = useState(getSettings().hoverDefault);
  const [popup, setPopup] = useState<PopupState | null>(null);
  // a new reply from the teacher: start on the Comments tab so the student sees it
  const hasNewReply = !readOnly && data.comments.some((c) => c.replies?.some((r) => !r.seen_at));
  const [tab, setTab] = useState<Tab>(focusComment || hasNewReply ? 'comments' : 'words');
  const [panelOpen, setPanelOpen] = useState(!!focusComment);
  const [activePin, setActivePin] = useState<number | null>(null);
  const [activeComment, setActiveComment] = useState<number | null>(focusComment ?? null);
  const [editingComment, setEditingComment] = useState<number | null>(null);
  const [commentBtn, setCommentBtn] = useState<CommentButtonState | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [dictReady, setDictReady] = useState(false);
  const [status, setStatus] = useState('');
  const [toast, setToast] = useState('');
  const [notesOpen, setNotesOpen] = useState(true);
  const [showTour, setShowTour] = useState(!readOnly && !getSettings().tourDone);

  const containerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ruler, setRuler] = useState<{ top: number; height: number } | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const popupRef = useRef<PopupState | null>(null);
  popupRef.current = popup;
  const timers = useRef<{ open?: number; close?: number; sel?: number; save?: number; toast?: number }>({});
  const hoverK = useRef<number>(-1);
  const highlighted = useRef<Element[]>([]);
  const lastPointer = useRef<'mouse' | 'touch' | 'pen'>('mouse');
  const down = useRef<{ x: number; y: number; t: number; k: number } | null>(null);
  const lastTap = useRef<{ k: number; t: number } | null>(null);
  const mouseDown = useRef(false);
  const lookupSeq = useRef(0);
  const lemmaCache = useRef<Map<number, string[]>>(new Map());

  useEffect(() => onSettings(setSettingsState), []);

  // ---- sync events ---------------------------------------------------------
  useEffect(() => {
    setSyncEvents({
      pinSaved: (temp, pin) => {
        setPins((ps) => ps.map((p) => (p.id === temp ? { ...p, ...pin } : p)));
        setActivePin((a) => (a === temp ? pin.id : a));
      },
      commentSaved: (temp, c) => {
        setComments((cs) => cs.map((x) => (x.id === temp ? { ...x, ...c } : x)));
        setActiveComment((a) => (a === temp ? c.id : a));
        setEditingComment((a) => (a === temp ? c.id : a));
      },
      failed: (m) => showToast(m),
      pending: (n, offline) => setStatus(n > 0 && offline ? tx('インターネットにつながっていません。つながったら自動で保存します。', 'You are offline. Everything will be saved when you are back online.') : ''),
    });
    return () => setSyncEvents({});
  }, []);

  function showToast(m: string) {
    setToast(m);
    clearTimeout(timers.current.toast);
    timers.current.toast = window.setTimeout(() => setToast(''), 2500);
  }

  // ---- dictionary prefetch -------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    const words = tokens.filter((t) => t.word).map((t) => t.text);
    prefetchText(words)
      .then(() => !cancelled && setDictReady(true))
      .catch(() => !cancelled && showToast(tx('辞書を読み込めませんでした。ページを開き直してみてください。', 'The dictionary did not load. Try opening the page again.')));
    return () => {
      cancelled = true;
    };
  }, [tokens]);

  // ---- word-level profile (counted once the dictionary is loaded) ------------
  const profile = useMemo(() => (dictReady ? profileText(plain, browserDict) : null), [dictReady, plain]);
  useEffect(() => {
    if (!profile || !canStoreProfile?.(text)) return;
    if (profileOutdated(text.version, text.profile_text_version, text.profile_dict_version)) void saveProfile(text.id, text.version, profile);
  }, [profile]);
  const savedLemmas = useMemo(() => new Set(pins.filter((p) => !p.detached).map((p) => p.lemma)), [pins]);

  // ---- decorations ---------------------------------------------------------
  const decos = useMemo<Deco[]>(() => {
    const d: Deco[] = [];
    for (const p of pins) if (!p.detached) d.push({ start: p.start, end: p.end, kind: 'pin', id: p.id });
    for (const c of comments) if (!c.detached) d.push({ start: c.start, end: c.end, kind: 'comment', id: c.id, tag: c.tag });
    if (draft) d.push({ start: draft.start, end: draft.end, kind: 'draft' });
    d.sort((a, b) => a.start - b.start || b.end - a.end);
    return d;
  }, [pins, comments, draft]);

  const dotted = useMemo(() => {
    const set = new Set<number>();
    if (!settings.dottedUnderline || !dictReady) return set;
    const lemmas = new Set(pins.filter((p) => !p.detached && !p.lemma.includes(' ')).map((p) => p.lemma));
    if (lemmas.size === 0) return set;
    const pinned = pins.filter((p) => !p.detached);
    tokens.forEach((t, k) => {
      if (!t.word) return;
      let cands = lemmaCache.current.get(k);
      if (!cands) {
        const w = normalizeWord(t.text);
        cands = [w, ...lemmaCandidates(w, browserDict).map((c) => c.lemma)];
        lemmaCache.current.set(k, cands);
      }
      if (!cands.some((c) => lemmas.has(c))) return;
      if (pinned.some((p) => p.start <= t.start && p.end >= t.end)) return;
      set.add(k);
    });
    return set;
  }, [pins, dictReady, settings.dottedUnderline, tokens]);

  // ---- helpers -------------------------------------------------------------
  const tokenEl = (k: number) => containerRef.current?.querySelector<HTMLElement>(`[data-k="${k}"]`) ?? null;

  function wordsFrom(k: number): string[] {
    const out: string[] = [];
    for (let j = k; j < tokens.length && out.length < 6; j++) if (tokens[j].word) out.push(tokens[j].text);
    return out;
  }

  async function lookupAt(k: number): Promise<LookupResult | null> {
    const words = wordsFrom(k);
    if (!isPrepared(words)) await prepareWords(words);
    return lookupToken(browserDict, tokens, k);
  }

  function clearHighlight() {
    for (const el of highlighted.current) el.classList.remove('hv', 'hv-first', 'hv-last');
    highlighted.current = [];
  }

  function highlight(start: number, end: number) {
    clearHighlight();
    const a = tokenAt(tokens, start);
    const b = tokenAt(tokens, end - 1);
    if (a < 0 || b < 0) return;
    for (let k = a; k <= b; k++) {
      containerRef.current?.querySelectorAll(`[data-k="${k}"]`).forEach((el) => {
        el.classList.add('hv');
        highlighted.current.push(el);
      });
    }
  }

  function commentsOver(start: number, end: number) {
    return comments.filter((c) => !c.detached && c.start < end && c.end > start);
  }

  function pinCovering(start: number, end: number) {
    return pins.find((p) => !p.detached && p.start <= start && p.end >= end);
  }

  const closePopup = useCallback(() => {
    clearTimeout(timers.current.open);
    clearTimeout(timers.current.close);
    hoverK.current = -1;
    lookupSeq.current++;
    clearHighlight();
    setPopup(null);
  }, []);

  function scheduleClose() {
    clearTimeout(timers.current.close);
    timers.current.close = window.setTimeout(closePopup, CLOSE_DELAY);
  }

  async function openPopup(k: number, touch: boolean) {
    const t = tokens[k];
    if (!t || !t.word || isNumberLike(t.text)) {
      closePopup();
      return;
    }
    const seq = ++lookupSeq.current;
    const t0 = performance.now();
    hoverK.current = k;
    const el = tokenEl(k);
    if (!el) return;
    const rectOf = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, bottom: r.bottom, width: r.width };
    };
    if (!isPrepared(wordsFrom(k))) {
      highlight(t.start, t.end);
      setPopup({ result: null, rect: rectOf(el), comments: commentsOver(t.start, t.end), touch });
    }
    const res = await lookupAt(k);
    if (seq !== lookupSeq.current) return;
    if (!res) {
      closePopup();
      return;
    }
    highlight(res.start, res.end);
    setPopup({ result: res, rect: rectOf(el), comments: commentsOver(t.start, t.end), touch });
    // time from the end of the hover delay until the card is on screen (used by the E2E check)
    requestAnimationFrame(() => {
      try {
        performance.measure('bbl-lookup', { start: t0, end: performance.now() });
      } catch {
        /* older browsers */
      }
    });
  }

  // ---- pinning -------------------------------------------------------------
  async function pinToken(k: number) {
    if (readOnly) return;
    const t = tokens[k];
    if (!t?.word || isNumberLike(t.text)) return;
    window.getSelection()?.removeAllRanges();
    setCommentBtn(null);
    const existing = pinCovering(t.start, t.end);
    if (existing) {
      setTab('words');
      setActivePin(existing.id);
      requestAnimationFrame(() => flash(document.querySelector(`[data-pin-card="${existing.id}"]`)));
      return;
    }
    const res = await lookupAt(k);
    const main: ResultEntry | undefined = res?.entries[0];
    const start = res?.start ?? t.start;
    const end = res?.end ?? t.end;
    const again = pinCovering(start, end);
    if (again) return;
    const pin: Pin = {
      id: tempId(),
      text_id: text.id,
      lemma: main?.key ?? normalizeWord(t.text),
      surface: plain.slice(start, end),
      start,
      end,
      quote: plain.slice(start, end),
      meaning: main ? mainMeaning(main.entry) : '',
      level: main?.entry.l ?? '',
      sentence: sentenceAround(plain, start, end),
      detached: 0,
      created_at: Date.now(),
    };
    setPins((ps) => [...ps, pin]);
    enqueue({
      kind: 'createPin',
      tempId: pin.id,
      textId: text.id,
      body: { lemma: pin.lemma, start, end, meaning: pin.meaning, level: pin.level, sentence: pin.sentence },
    });
    setTab('words');
    setActivePin(pin.id);
    if (window.matchMedia('(max-width: 899px)').matches) showToast(tx(`${pin.lemma} を保存しました`, `Saved ${pin.lemma}`));
  }

  function unpin(pin: Pin) {
    setPins((ps) => ps.filter((p) => p.id !== pin.id));
    enqueue({ kind: 'deletePin', id: pin.id });
  }

  // ---- comments ------------------------------------------------------------
  function snap(start: number, end: number): { start: number; end: number } {
    const i = tokenAt(tokens, start);
    if (i >= 0 && tokens[i].word) start = tokens[i].start;
    else while (start < end && /\s/.test(plain[start])) start++;
    const j = tokenAt(tokens, end - 1);
    if (j >= 0 && tokens[j].word) end = tokens[j].end;
    else while (end > start && /\s/.test(plain[end - 1])) end--;
    return { start, end };
  }

  function offerComment(touch: boolean) {
    if (readOnly || !containerRef.current) return;
    const sel = selectionRange(containerRef.current);
    if (!sel) {
      setCommentBtn(null);
      return;
    }
    const { start, end } = snap(sel.start, sel.end);
    if (end <= start) return;
    const r = sel.rect;
    const vw = document.documentElement.clientWidth;
    const left = Math.min(Math.max(8, r.right - 40), vw - 140) + window.scrollX;
    // Touch: put the button below the selection, clear of the OS menu (shown above) and the handles.
    const top = touch ? r.bottom + 30 + window.scrollY : r.top - 52 + window.scrollY;
    setCommentBtn({ left, top: Math.max(window.scrollY + 8, top), start, end, tooLong: end - start > MAX_COMMENT });
    closePopup();
  }

  function startDraft() {
    if (!commentBtn || commentBtn.tooLong) return;
    const sel = window.getSelection();
    const rect = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    const vw = document.documentElement.clientWidth;
    const width = Math.min(410, vw - 16);
    const left = rect ? Math.min(Math.max(8, rect.left), vw - width - 8) + window.scrollX : commentBtn.left;
    const top = rect ? rect.bottom + 10 + window.scrollY : commentBtn.top + 40;
    setDraft({ start: commentBtn.start, end: commentBtn.end, left, top });
    setCommentBtn(null);
    sel?.removeAllRanges();
  }

  // near the bottom of the window the comment box would open partly off screen
  const draftRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = draftRef.current;
    if (!draft || !el || getComputedStyle(el).position === 'fixed') return;
    const hidden = el.getBoundingClientRect().bottom + 16 - window.innerHeight;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (hidden > 0) window.scrollBy({ top: hidden, behavior: still ? 'auto' : 'smooth' });
  }, [draft]);

  function saveDraft(body: string, tag: string) {
    if (!draft) return;
    const now = Date.now();
    const c: Comment = {
      id: tempId(),
      text_id: text.id,
      start: draft.start,
      end: draft.end,
      quote: plain.slice(draft.start, draft.end),
      body,
      tag,
      detached: 0,
      created_at: now,
      updated_at: now,
    };
    setComments((cs) => [...cs, c]);
    enqueue({ kind: 'createComment', tempId: c.id, textId: text.id, body: { start: c.start, end: c.end, body, tag } });
    setDraft(null);
    setTab('comments');
    setActiveComment(c.id);
  }

  function saveEdit(c: Comment, body: string, tag: string) {
    setComments((cs) => cs.map((x) => (x.id === c.id ? { ...x, body, tag, updated_at: Date.now() } : x)));
    enqueue({ kind: 'updateComment', id: c.id, body: { body, tag } });
    setEditingComment(null);
  }

  function deleteComment(c: Comment) {
    setComments((cs) => cs.filter((x) => x.id !== c.id));
    enqueue({ kind: 'deleteComment', id: c.id });
    if (activeComment === c.id) setActiveComment(null);
  }

  function openComment(id: number) {
    closePopup();
    setTab('comments');
    setPanelOpen(true);
    setActiveComment(id);
    setEditingComment(null);
    requestAnimationFrame(() => flash(document.querySelector(`[data-comment-card="${id}"]`)));
  }

  function scrollToRange(start: number, end: number) {
    const a = tokenAt(tokens, start);
    const el = a >= 0 ? tokenEl(a) : null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 120 || r.bottom > window.innerHeight - 120) {
      window.scrollTo({ top: r.top + window.scrollY - window.innerHeight / 3, behavior: smooth() });
    }
    const b = tokenAt(tokens, end - 1);
    for (let k = a; k <= b; k++) containerRef.current?.querySelectorAll(`[data-k="${k}"]`).forEach((x) => flash(x));
  }

  // ---- pointer handling on the text ------------------------------------------
  function wordIndexFrom(target: EventTarget | null): number {
    const el = (target as Element | null)?.closest?.('.w[data-k]') as HTMLElement | null;
    return el ? Number(el.dataset.k) : -1;
  }

  /** Reading guide: move the band to the line of the word under the pointer. */
  function moveRuler(target: EventTarget | null) {
    if (!settings.ruler) return;
    const el = (target as Element | null)?.closest?.('[data-k]') as HTMLElement | null;
    const wrap = wrapRef.current;
    const text = containerRef.current;
    if (!el || !wrap || !text) return;
    const r = el.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    const line = parseFloat(getComputedStyle(text).lineHeight) || r.height;
    setRuler({ top: r.top - w.top - (line - r.height) / 2, height: line });
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    moveRuler(e.target);
    lastPointer.current = e.pointerType === 'pen' ? 'pen' : 'mouse';
    if (!hoverOn || mouseDown.current || draft) return;
    const k = wordIndexFrom(e.target);
    if (k === hoverK.current) {
      clearTimeout(timers.current.close);
      return;
    }
    clearTimeout(timers.current.open);
    if (k < 0) {
      if (popupRef.current) scheduleClose();
      hoverK.current = -1;
      return;
    }
    clearTimeout(timers.current.close);
    hoverK.current = k;
    timers.current.open = window.setTimeout(() => {
      if (hoverK.current === k) void openPopup(k, false);
    }, HOVER_DELAY);
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'touch') moveRuler(e.target);
    lastPointer.current = e.pointerType === 'touch' ? 'touch' : e.pointerType === 'pen' ? 'pen' : 'mouse';
    down.current = { x: e.clientX, y: e.clientY, t: Date.now(), k: wordIndexFrom(e.target) };
    if (e.pointerType !== 'touch') {
      mouseDown.current = true;
      setCommentBtn(null);
      // also when it is not open yet: it would open in the middle of a selection
      closePopup();
    }
  }

  function onPointerUp(e: PointerEvent) {
    mouseDown.current = false;
    const d = down.current;
    down.current = null;
    if (e.pointerType !== 'touch' || !d) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10;
    const long = Date.now() - d.t > 500;
    if (moved || long) return; // a scroll or a long-press selection
    const k = wordIndexFrom(e.target);
    if (k < 0) {
      closePopup();
      lastTap.current = null;
      return;
    }
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && prev.k === k && now - prev.t < DOUBLE_TAP_MS) {
      lastTap.current = null;
      e.preventDefault();
      void pinToken(k);
      return;
    }
    lastTap.current = { k, t: now };
    if (!hoverOn) return;
    // tap on a commented word with the popup already open for it: open the comment
    void openPopup(k, true);
  }

  function onMouseUp(e: MouseEvent) {
    mouseDown.current = false;
    if (lastPointer.current === 'touch') return;
    if (e.detail >= 2) return; // double/triple click: pinning, never comments
    setTimeout(() => offerComment(false), 0);
  }

  function onDblClick(e: MouseEvent) {
    if (lastPointer.current === 'touch') return;
    const k = wordIndexFrom(e.target);
    window.getSelection()?.removeAllRanges();
    setCommentBtn(null);
    if (k >= 0) void pinToken(k);
  }

  function onClick(e: MouseEvent) {
    if (lastPointer.current === 'touch' || e.detail !== 1) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const seg = (e.target as Element).closest?.('[data-c]') as HTMLElement | null;
    if (seg?.dataset.c) {
      const id = Number(seg.dataset.c.split(',')[0]);
      if (id) openComment(id);
    }
  }

  // ---- document-level listeners -----------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]');
      if (e.key === 'Escape') {
        closePopup();
        setCommentBtn(null);
        if (!typing) setDraft(null);
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'h' || e.key === 'H')) {
        setHoverOn((v) => {
          if (v) closePopup();
          return !v;
        });
      }
    };
    const onDocDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (t.closest?.('.popup, .comment-btn, .comment-draft, .panel, .text')) return;
      closePopup();
      setCommentBtn(null);
    };
    const onSel = () => {
      if (lastPointer.current !== 'touch') return;
      clearTimeout(timers.current.sel);
      timers.current.sel = window.setTimeout(() => offerComment(true), 450);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDocDown);
    document.addEventListener('selectionchange', onSel);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDocDown);
      document.removeEventListener('selectionchange', onSel);
    };
  });

  // ---- reading position -----------------------------------------------------
  function firstVisibleOffset(): number {
    const c = containerRef.current;
    if (!c) return 0;
    const y = 110;
    for (const blk of c.children) {
      const r = blk.getBoundingClientRect();
      if (r.bottom <= y) continue;
      if (r.top >= y) return Number((blk.querySelector('[data-s]') as HTMLElement | null)?.dataset.s ?? 0);
      const el = tokenElement(document.elementFromPoint(r.left + 4, y));
      if (el) return Number(el.dataset.s);
      return Number((blk.querySelector('[data-s]') as HTMLElement | null)?.dataset.s ?? 0);
    }
    return 0;
  }

  useLayoutEffect(() => {
    const target = focusComment ? comments.find((c) => c.id === focusComment)?.start : data.state?.scroll_pos;
    if (!target) return;
    const k = tokenAt(tokens, target);
    const el = k >= 0 ? tokenEl(k) : null;
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - (focusComment ? window.innerHeight / 3 : 110);
      window.scrollTo(0, Math.max(0, top));
      if (focusComment) {
        const c = comments.find((x) => x.id === focusComment);
        if (c) setTimeout(() => scrollToRange(c.start, c.end), 50);
      }
    }
  }, []);

  useEffect(() => {
    if (!savePosition) return;
    let last = data.state?.scroll_pos ?? 0;
    const save = (keepalive = false) => {
      const pos = firstVisibleOffset();
      if (pos === last) return;
      last = pos;
      put(`/texts/${text.id}/state`, { scroll_pos: pos }).catch(() => {});
      if (keepalive) {
        fetch(`/api/texts/${text.id}/state`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scroll_pos: pos }),
          keepalive: true,
        }).catch(() => {});
      }
    };
    const onScroll = () => {
      clearTimeout(timers.current.save);
      timers.current.save = window.setTimeout(() => save(), 1500);
    };
    const onHide = () => save(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onHide);
      clearTimeout(timers.current.save);
      save();
    };
  }, []);

  // ---- render -----------------------------------------------------------------
  const entryFor = (pin: Pin): ResultEntry | null => {
    const e = browserDict.entry(pin.lemma);
    if (!e) {
      void prepareWords([pin.lemma.split(' ')[0]]).then(() => setActivePin((a) => a));
      return null;
    }
    return { key: pin.lemma, headword: e.v[0]?.h ?? pin.lemma, entry: e, variants: e.v, isPhrase: pin.lemma.includes(' ') };
  };

  return (
    <div class={`reader${panelOpen ? ' sheet-open' : ''}`}>
      <div class="reader-toolbar">
        <a class="reader-back" href={backHref} aria-label={t('back')} title={tip('back')}>
          <Icon name="back" size={22} />
        </a>
        <h1 class="reader-title">{text.title}</h1>
        <div class="reader-tools">
          {tools?.(text)}
          <button
            type="button"
            class={`toggle${hoverOn ? ' on' : ''}`}
            aria-pressed={hoverOn}
            title={tx('単語の意味を出す・出さない（Hキー）', 'Show or hide word meanings (H key)')}
            onClick={() => {
              if (hoverOn) closePopup();
              setHoverOn(!hoverOn);
            }}
          >
            <J k="hoverDict" />
            <span class="toggle-state" aria-hidden="true" />
          </button>
          <span class="font-btns" role="group" aria-label={t('fontSize')}>
            <button
              type="button"
              class="btn btn-small font-btn"
              aria-label={tx('文字を小さく', 'Smaller text')}
              title="Smaller text"
              disabled={settings.fontSize <= 0}
              onClick={() => updateSettings({ fontSize: settings.fontSize - 1 })}
            >
              A−
            </button>
            <button
              type="button"
              class="btn btn-small font-btn"
              aria-label={tx('文字を大きく', 'Larger text')}
              title="Larger text"
              disabled={settings.fontSize >= FONT_SIZES.length - 1}
              onClick={() => updateSettings({ fontSize: settings.fontSize + 1 })}
            >
              A+
            </button>
          </span>
          <button
            type="button"
            class={`btn btn-small support-btn${supportOpen ? ' on' : ''}`}
            aria-expanded={supportOpen}
            onClick={() => setSupportOpen(!supportOpen)}
          >
            <J k="readingSupport" />
          </button>
        </div>
        {supportOpen && (
          <div class="support-pop" role="dialog" aria-label={t('readingSupport')}>
            <ReadingSupport compact />
            <button type="button" class="btn btn-small" onClick={() => setSupportOpen(false)}>
              <J k="close" />
            </button>
          </div>
        )}
      </div>
      {banner}
      <div class="reader-layout">
        <div class="reader-main reader-column">
          {text.notes_ja && (
            <details class="memo notes-ja" open={notesOpen} onToggle={(e) => setNotesOpen((e.target as HTMLDetailsElement).open)}>
              <summary>
                <L k="notesJa" inline />
              </summary>
              <p class="pen" lang="ja">
                {jp(text.notes_ja)}
              </p>
            </details>
          )}
          {/* always rendered (space reserved from the start) so the text never jumps when the count arrives */}
          {(!profile || profile.tokens > 0) && (
            <details class="level-panel">
              <summary>
                <L k="wordLevels" inline />
                <span class="level-panel-brief">
                  {!profile
                    ? '…'
                    : profile.above.length > 0
                      ? tx(`B2以上が${profile.above.length}語`, `${profile.above.length} ${profile.above.length === 1 ? 'word' : 'words'} at B2 or above`)
                      : tx('A1からB1まで', 'A1 to B1')}
                </span>
              </summary>
              {profile ? (
                <StudentProfile profile={profile} saved={savedLemmas} onJump={(offset) => scrollToRange(offset, offset + 1)} />
              ) : (
                <p class="muted">
                  <J k="loading" />
                </p>
              )}
            </details>
          )}
          <div
            class={`text-wrap${hoverOn ? '' : ' hover-off'}`}
            onPointerMove={onPointerMove}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'touch' && popupRef.current) scheduleClose();
              clearTimeout(timers.current.open);
              hoverK.current = -1;
            }}
            onMouseUp={onMouseUp}
            onDblClick={onDblClick}
            onClick={onClick}
            ref={wrapRef}
          >
            {settings.ruler && ruler && <div class="ruler" style={{ top: `${ruler.top}px`, height: `${ruler.height}px` }} aria-hidden="true" />}
            <TextView parsed={parsed} tokens={tokens} decos={decos} dotted={dotted} containerRef={containerRef} bionic={settings.bionic} />
          </div>
          {!readOnly && <TheEnd saved={pins.filter((p) => !p.detached).length} />}
        </div>
        <SidePanel
          tab={tab}
          setTab={setTab}
          open={panelOpen}
          setOpen={setPanelOpen}
          pins={pins}
          comments={comments}
          activePin={activePin}
          activeComment={activeComment}
          editingComment={editingComment}
          readOnly={readOnly}
          entryFor={entryFor}
          onPinClick={(p) => {
            setActivePin(p.id);
            scrollToRange(p.start, p.end);
          }}
          onUnpin={unpin}
          onCommentClick={(c) => {
            setActiveComment(c.id);
            scrollToRange(c.start, c.end);
          }}
          onEditComment={(c) => setEditingComment(c ? c.id : null)}
          onSaveComment={saveEdit}
          onDeleteComment={deleteComment}
          status={status}
          canReply={canReply}
          onRepliesChange={(c, replies) => setComments((cs) => cs.map((x) => (x.id === c.id ? { ...x, replies } : x)))}
        />
      </div>

      {popup && (
        <Popup
          state={popup}
          pinned={!!popup.result && pins.some((p) => !p.detached && p.start < popup.result!.end && p.end > popup.result!.start)}
          onEnter={() => clearTimeout(timers.current.close)}
          onLeave={(e) => {
            if (e.pointerType !== 'touch') scheduleClose();
          }}
          onOpenComment={openComment}
          onSpeakSentence={() => popup.result && speak(sentenceAround(plain, popup.result.start, popup.result.end))}
        />
      )}

      {commentBtn && (
        <button
          type="button"
          class={`comment-btn${commentBtn.tooLong ? ' too-long' : ''}`}
          style={{ left: `${commentBtn.left}px`, top: `${commentBtn.top}px` }}
          onPointerDown={(e) => e.preventDefault()}
          onClick={startDraft}
          disabled={commentBtn.tooLong}
        >
          {commentBtn.tooLong ? (
            <span>{tx('一度に選べるのは500文字までです', 'You can select up to 500 characters')}</span>
          ) : (
            <J k="comment" />
          )}
        </button>
      )}

      {draft && (
        <div ref={draftRef} class="comment-draft" style={{ left: `${draft.left}px`, top: `${draft.top}px` }}>
          <CommentForm quote={plain.slice(draft.start, draft.end)} onSave={saveDraft} onCancel={() => setDraft(null)} />
        </div>
      )}

      {toast && (
        <div class="toast" role="status">
          {toast}
        </div>
      )}

      {showTour && (
        <Tour
          onDone={() => {
            setShowTour(false);
            updateSettings({ tourDone: true });
          }}
        />
      )}
    </div>
  );
}

/** Under the last line: the hamster is pleased, and the words saved here are one tap away. */
function TheEnd({ saved }: { saved: number }) {
  return (
    <div class="the-end">
      <Pic name="hamster-happy" h={118} lazy />
      <Bubble k="hamEnd" sub={false}>
        {saved > 0 && (
          <p class="the-end-words">
            <Say ja={`${saved}語保存しました。`} en={`You saved ${saved} word${saved === 1 ? '' : 's'}.`} />
            <a class="bubble-link" href="/review">
              <J k="startReview" />
            </a>
          </p>
        )}
      </Bubble>
    </div>
  );
}
