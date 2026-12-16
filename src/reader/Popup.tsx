import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { LookupResult } from '../dict/lookup';
import { DictLinks, EntryView, SpeakerIcon } from './EntryView';
import { canSpeak } from './speech';
import type { Comment } from './types';
import { TAG_LABEL } from './tags';

export interface PopupState {
  result: LookupResult | null; // null while loading
  rect: { left: number; top: number; bottom: number; width: number }; // viewport coordinates
  comments: Comment[];
  touch: boolean;
}

const MARGIN = 8;
const GAP = 6;

export function Popup({
  state,
  pinned,
  onEnter,
  onLeave,
  onOpenComment,
  onSpeakSentence,
}: {
  state: PopupState;
  pinned: boolean;
  onEnter: () => void;
  onLeave: (e: PointerEvent) => void;
  onOpenComment: (id: number) => void;
  /** Read the whole sentence around the word aloud. */
  onSpeakSentence?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; maxHeight?: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    el.style.maxHeight = '';
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const r = state.rect;
    let left = r.left;
    left = Math.max(MARGIN, Math.min(left, vw - w - MARGIN));
    // The card never covers its word, or the second tap of a double-tap would
    // land on the card. If it fits on neither side it goes where there is more
    // room and scrolls. On phones the words sheet takes the bottom of the screen.
    const sheet = window.matchMedia('(max-width: 899px)').matches ? (document.querySelector('.panel-tabs')?.clientHeight ?? 0) : 0;
    const ceiling = document.querySelector('.reader-toolbar')?.getBoundingClientRect().bottom ?? 0;
    const roomBelow = vh - sheet - MARGIN - (r.bottom + GAP);
    const roomAbove = r.top - GAP - ceiling - MARGIN;
    const above = h > roomBelow && roomAbove > roomBelow;
    const room = Math.max(120, above ? roomAbove : roomBelow);
    const top = above ? r.top - GAP - Math.min(h, room) : r.bottom + GAP;
    setPos({ left: left + window.scrollX, top: top + window.scrollY, above, maxHeight: h > room ? room : undefined });
  }, [state]);

  const res = state.result;
  return (
    <div
      ref={ref}
      class={`popup${pos?.above ? ' popup-above' : ''}`}
      role="dialog"
      aria-label="辞書"
      style={pos ? { left: `${pos.left}px`, top: `${pos.top}px`, maxHeight: pos.maxHeight ? `${pos.maxHeight}px` : undefined } : { left: '-9999px', top: '0px' }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
    >
      {state.comments.map((c) => (
        <button type="button" key={c.id} class={`popup-comment tag-${c.tag || 'none'}`} onClick={() => onOpenComment(c.id)}>
          <span class="popup-comment-label">
            {TAG_LABEL[c.tag] ?? 'コメント'}
          </span>
          <span class="popup-comment-body">{c.body}</span>
          {c.replies && c.replies.length > 0 && (
            <span class="popup-comment-reply">
              先生より：{c.replies[c.replies.length - 1].body}
            </span>
          )}
        </button>
      ))}
      {!res && <div class="popup-loading">読み込んでいます…</div>}
      {res?.note && (
        <div class="popup-note" lang="ja">
          {res.note.surface} = {res.note.expansion}
          {!res.note.possessive && ' の短縮形'}
        </div>
      )}
      {res?.hint === 'proper' && (
        <div class="popup-hint" lang="ja">
          人や場所の名前かもしれません
        </div>
      )}
      {res?.hint === 'notfound' && (
        <div class="popup-hint" lang="ja">
          この辞書にはのっていません
        </div>
      )}
      {res && res.entries.length === 0 && <DictLinks word={res.surface} />}
      {res?.entries.map((e, i) => (
        <div class={i > 0 ? 'popup-entry popup-entry-more' : 'popup-entry'} key={`${e.key}-${i}`}>
          <EntryView e={e} compact={i > 0} showLinks={i === 0} />
        </div>
      ))}
      {res && (res.entries.length > 0 || (onSpeakSentence && canSpeak())) && (
        <div class="popup-foot" lang="ja">
          {res.entries.length > 0 && <span>{pinned ? '保存済み' : state.touch ? 'ダブルタップで保存' : 'ダブルクリックで保存'}</span>}
          {onSpeakSentence && canSpeak() && (
            <button
              type="button"
              class="popup-sentence"
              title="Read this sentence aloud"
              onClick={(e) => {
                e.stopPropagation();
                onSpeakSentence();
              }}
            >
              <SpeakerIcon /> 文を聞く
            </button>
          )}
        </div>
      )}
    </div>
  );
}
