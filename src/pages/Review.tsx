import { useEffect, useRef, useState } from 'preact/hooks';
import { get, post } from '../api';
import { J, jp, L } from '../components/Bi';
import { Pic, type PicName } from '../components/Pic';
import { Empty, ErrorBox, Loading } from '../components/Status';
import { InContext } from '../components/InContext';
import { T, type Key } from '../i18n';
import { Week } from './Home';
import { browserDict, prepareWords } from '../dict/store';
import type { ResultEntry } from '../dict/lookup';
import { EntryView, Level, SpeakerIcon } from '../reader/EntryView';
import { canSpeak, speak } from '../reader/speech';

/** FSRS card states, as stored on the server. */
const NEW = 0;
const LEARNING = 1;
const RELEARNING = 3;

type Grade = 1 | 2 | 3 | 4;

interface QCard {
  id: number;
  lemma: string;
  state: number;
  due: number;
  reps: number;
  lapses: number;
  /** When the card would be due again for each answer (ms). */
  preview: Record<string, number>;
  info: { meaning: string; level: string; sentence: string; quote: string; text_id: number; text_title: string };
}

interface Summary {
  due: number;
  new: number;
  done_today: number;
  has_cards: boolean;
  week?: { done: boolean[]; today: number };
}

const GRADES: { g: Grade; k: Key; face: PicName }[] = [
  { g: 1, k: 'gradeAgain', face: 'face-trouble' },
  { g: 2, k: 'gradeHard', face: 'face-scared' },
  { g: 3, k: 'gradeGood', face: 'face-ok' },
  { g: 4, k: 'gradeEasy', face: 'face-happy' },
];

/** "1分", "10分", "3日", "2.5か月" — how long until the card comes back. */
export function formatWait(ms: number): string {
  const min = ms / 60_000;
  if (min < 60) return `${Math.max(1, Math.round(min))}分`;
  const h = min / 60;
  if (h < 24) return `${Math.round(h)}時間`;
  const d = h / 24;
  if (d < 30) return `${Math.round(d)}日`;
  if (d < 365) return `${(d / 30).toFixed(1).replace(/\.0$/, '')}か月`;
  return `${(d / 365).toFixed(1).replace(/\.0$/, '')}年`;
}

/**
 * Which card to show next: learning cards that are due, then today's review
 * cards, then new cards; when only learning cards remain, the soonest one
 * (like Anki's "learn ahead").
 */
export function nextCard(cards: QCard[], now: number): QCard | null {
  const learning = cards.filter((c) => c.state === LEARNING || c.state === RELEARNING).sort((a, b) => a.due - b.due);
  if (learning[0] && learning[0].due <= now) return learning[0];
  const review = cards.find((c) => c.state !== NEW && c.state !== LEARNING && c.state !== RELEARNING);
  if (review) return review;
  const fresh = cards.find((c) => c.state === NEW);
  if (fresh) return fresh;
  return learning[0] ?? null;
}

export function Review() {
  const [cards, setCards] = useState<QCard[] | null>(null);
  const [current, setCurrent] = useState<QCard | null>(null);
  const [back, setBack] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [doneBefore, setDoneBefore] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [entry, setEntry] = useState<ResultEntry | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removed, setRemoved] = useState<QCard | null>(null);
  const skew = useRef(0); // server clock minus this device's clock
  const shownAt = useRef(Date.now());

  const now = () => Date.now() + skew.current;

  function show(list: QCard[]) {
    const next = nextCard(list, now());
    setCurrent(next);
    setBack(false);
    setEntry(null);
    shownAt.current = Date.now();
    if (!next) {
      get<Summary>('/review/summary')
        .then(setSummary)
        .catch(() => setSummary(null));
    }
  }

  async function load() {
    setError('');
    try {
      const q = await get<{ cards: QCard[]; now: number; done_today: number }>('/review/queue');
      skew.current = q.now - Date.now();
      setDoneBefore(q.done_today);
      setCards(q.cards);
      show(q.cards);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // the full dictionary entry for the back of the card
  useEffect(() => {
    if (!current) return;
    let live = true;
    const lemma = current.lemma;
    prepareWords([lemma.split(' ')[0]])
      .then(() => {
        const e = browserDict.entry(lemma);
        if (live && e) setEntry({ key: lemma, headword: e.v[0]?.h ?? lemma, entry: e, variants: e.v, isPhrase: lemma.includes(' ') });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current?.id]);

  async function answer(g: Grade) {
    if (!current || !cards || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await post<{ card: Omit<QCard, 'info'>; now: number }>(`/review/${current.id}/answer`, {
        rating: g,
        duration_ms: Date.now() - shownAt.current,
      });
      skew.current = r.now - Date.now();
      const updated: QCard = { ...current, ...r.card };
      // still learning (back in a few minutes): keep it in today's session
      const stays = updated.state === LEARNING || updated.state === RELEARNING;
      const rest = cards.filter((c) => c.id !== current.id);
      const list = stays ? [...rest, updated] : rest;
      setCards(list);
      setAnswered((n) => n + 1);
      setRemoved(null);
      show(list);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function iKnowThis() {
    if (!current || !cards) return;
    const card = current;
    try {
      await post(`/review/${card.id}/suspend`, { suspended: true });
      const list = cards.filter((c) => c.id !== card.id);
      setCards(list);
      setRemoved(card);
      show(list);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function undoRemove() {
    if (!removed || !cards) return;
    await post(`/review/${removed.id}/suspend`, { suspended: false });
    const list = [removed, ...cards];
    setCards(list);
    setRemoved(null);
    setSummary(null);
    setCurrent(removed);
    setBack(false);
    shownAt.current = Date.now();
  }

  // keys: Space/Enter shows the answer (then means 正解), 1–4 answer.
  // The handler is replaced on every render (not in an effect), so a key
  // pressed right after the card turns over already sees the back.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e: KeyboardEvent) => {
    if (!current || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (back) void answer(3);
      else setBack(true);
    } else if (back && /^[1-4]$/.test(e.key)) {
      e.preventDefault();
      void answer(Number(e.key) as Grade);
    }
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (error && !cards) return <main class="page">{<ErrorBox message={error} onRetry={load} />}</main>;
  if (!cards) return <Loading />;

  const left = cards.length;

  return (
    <main class="page review-page">
      <div class="review-top">
        <h1 class="page-title">
          <L k="review" inline />
        </h1>
        {current && (
          <span class="review-count" lang="ja">
            のこり <b>{left}</b> 枚
          </span>
        )}
      </div>
      {error && <ErrorBox message={error} />}
      {removed && (
        <p class="notice review-undo" role="status">
          <span>
            <b lang="en">{removed.lemma}</b> <J k="removedFromReview" />
          </span>
          <button type="button" class="link-btn" onClick={undoRemove}>
            <J k="undo" />
          </button>
        </p>
      )}

      {current ? (
        <div class="review-card ring-card" key={current.id}>
          <div class="review-word-row">
            <span class="review-word" lang="en">
              {current.lemma}
            </span>
            {canSpeak() && (
              <button type="button" class="icon-btn" onClick={() => speak(current.lemma)} aria-label={T.listenWord.ja} title={T.listenWord.en}>
                <SpeakerIcon />
              </button>
            )}
            <Level level={current.info.level} eiken />
          </div>
          {current.info.sentence && (
            <p class="review-sentence" lang="en">
              <InContext sentence={current.info.sentence} quote={current.info.quote} max={400} />
            </p>
          )}

          {!back ? (
            // the red sheet (赤シート) students lay over answers written in red pen
            <button type="button" class="review-show" onClick={() => setBack(true)}>
              <J k="showAnswer" />
            </button>
          ) : (
            <div class="review-back">
              <p class="review-meaning" lang="ja">
                {jp(current.info.meaning)}
              </p>
              {entry && (
                <div class="review-entry">
                  <EntryView e={entry} inCard showLinks={false} />
                </div>
              )}
              <div class="review-grades" role="group" aria-label="どのくらい覚えていましたか">
                {GRADES.map(({ g, k, face }) => (
                  <button key={g} type="button" class={`grade grade-${g}`} disabled={busy} onClick={() => answer(g)}>
                    <Pic name={face} h={46} class="face" />
                    <span class="grade-label" lang="ja" title={T[k].en}>
                      {T[k].ja}
                    </span>
                    <span class="grade-wait">{formatWait(current.preview[String(g)] - now())}後</span>
                  </button>
                ))}
              </div>
              <p class="review-help">
                <J k="gradeHelp" />
              </p>
              <button type="button" class="link-btn" onClick={iKnowThis}>
                <J k="iKnowThis" />
              </button>
            </div>
          )}
        </div>
      ) : summary && !summary.has_cards ? (
        <Empty pic="cat">
          <p>
            <L k="reviewNoCards" />
          </p>
          <a class="btn" href="/">
            <J k="toHome" />
          </a>
        </Empty>
      ) : (
        <div class="review-done">
          <div class="review-done-pics">
            <Pic name="hamster-happy" h={190} />
            <Pic name="stamp" h={128} alt="たいへんよくできました" class="review-stamp" />
          </div>
          <h2>
            <J k="reviewFinished" />
          </h2>
          <p class="review-done-stats" lang="ja">
            今日は <b>{summary?.done_today ?? doneBefore + answered}</b> 枚めくりました。
          </p>
          {summary?.week && <Week week={summary.week} />}
          <p class="muted">
            <J k="reviewHow" />
          </p>
          <a class="btn" href="/">
            <J k="toHome" />
          </a>
        </div>
      )}
    </main>
  );
}
