import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { L } from '../components/Bi';
import { Icon } from '../components/Icon';
import { Loading, ErrorBox } from '../components/Status';
import { formatDate } from '../format';
import { T, type Key } from '../i18n';
import { useSession } from '../session';
import { getSettings, updateSettings } from '../settings';
import { useStudentMode } from '../studentMode';

interface TextItem {
  id: number;
  title: string;
  notes_ja: string;
  created_at: number;
  first_opened_at: number | null;
  last_opened_at: number | null;
  pin_count: number;
  comment_count: number;
  personal: number;
  /** word-level summary (null until the text has been counted) */
  within_b1: number | null;
  above_b1: number | null;
}

interface ReviewSummary {
  due: number;
  new: number;
  done_today: number;
  streak: number;
  has_cards: boolean;
  reviewed?: boolean;
}

export function Home() {
  const { me } = useSession();
  const mode = useStudentMode();
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState('');
  const [review, setReview] = useState<ReviewSummary | null>(null);
  const [startHidden, setStartHidden] = useState(getSettings().startHidden);
  // in student mode the instructor can look at one class's texts
  const query = me?.role === 'instructor' && mode.classId ? `?class=${mode.classId}` : '';

  useEffect(() => {
    setTexts(null);
    get<{ texts: TextItem[] }>(`/texts${query}`)
      .then((r) => setTexts(r.texts))
      .catch((e) => setError(e.message));
  }, [query]);

  useEffect(() => {
    get<ReviewSummary>('/review/summary')
      .then(setReview)
      .catch(() => setReview(null));
  }, []);

  const assigned = texts?.filter((t) => !t.personal) ?? [];
  const mine = texts?.filter((t) => t.personal) ?? [];

  return (
    <main class="page home">
      <Greeting name={me?.display_name ?? ''} />
      {error && <ErrorBox message={error} />}
      {!texts && !error && <Loading />}
      {texts && (
        <>
          {!startHidden && review && (
            <GettingStarted
              texts={texts}
              reviewed={!!review.reviewed}
              onHide={() => {
                setStartHidden(true);
                updateSettings({ startHidden: true });
              }}
            />
          )}

          <div class="next-grid">
            <NextText texts={texts} />
            {review && <ReviewPanel s={review} />}
          </div>

          <section class="section">
            <div class="section-head">
              <h2>
                <L k="fromTeacher" inline />
              </h2>
            </div>
            {assigned.length === 0 ? (
              <p class="empty-box">
                <L k="noTexts" inline />
              </p>
            ) : (
              <TextList texts={assigned} />
            )}
          </section>

          <section class="section my-readings">
            <div class="section-head">
              <h2>
                <L k="myReadings" inline />
              </h2>
              <a class="btn btn-primary" href="/readings/new">
                <Icon name="plus" size={18} />
                <L k="addReading" inline />
              </a>
            </div>
            {mine.length === 0 ? (
              <p class="empty-box">
                <Icon name="camera" size={22} />
                <L k="myReadingsHelp" />
              </p>
            ) : (
              <TextList texts={mine} editable />
            )}
          </section>
        </>
      )}
    </main>
  );
}

/** "こんにちは、Aikoさん" and today's date. Numbered slots ("Student 03") get no name. */
function Greeting({ name }: { name: string }) {
  const shown = /^student \d+$/i.test(name.trim()) ? '' : name.trim();
  const today = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
  return (
    <header class="home-head">
      <h1 class="home-hello">
        <span lang="ja">
          {T.hello.ja}
          {shown && `、${shown}さん`}
        </span>
      </h1>
      <p class="home-date" lang="ja">
        {today}
      </p>
    </header>
  );
}

/** The text to read next: the one opened most recently, or the first unread one. */
function NextText({ texts }: { texts: TextItem[] }) {
  const opened = texts.filter((t) => t.last_opened_at).sort((a, b) => (b.last_opened_at ?? 0) - (a.last_opened_at ?? 0));
  const assigned = texts.filter((t) => !t.personal);
  const t = opened[0] ?? assigned.find((x) => !x.first_opened_at) ?? assigned[0];
  if (!t) {
    return (
      <section class="next-tile next-read">
        <p class="next-label">
          <Icon name="read" size={18} />
          <L k="myReadings" inline />
        </p>
        <p class="next-text muted" lang="ja">
          <L k="addFirstReading" />
        </p>
        <a class="btn btn-primary" href="/readings/new">
          <Icon name="plus" size={18} />
          <L k="addReading" inline />
        </a>
      </section>
    );
  }
  const resume = !!opened[0];
  return (
    <section class="next-tile next-read">
      <p class="next-label">
        <Icon name="read" size={18} />
        <L k={resume ? 'lastRead' : 'firstText'} inline />
      </p>
      <h2 class="next-title" lang="en">
        {t.title}
      </h2>
      {t.notes_ja && (
        <p class="next-text" lang="ja">
          {t.notes_ja.split('\n')[0]}
        </p>
      )}
      <div class="next-foot">
        <a class="btn btn-primary" href={`/read/${t.id}`}>
          <L k={resume ? 'continueReading' : 'startReading'} inline />
          <Icon name="next" size={18} />
        </a>
        {(t.pin_count > 0 || t.comment_count > 0) && (
          <span class="counts" lang="ja">
            <span>
              <Icon name="words" size={16} /> {t.pin_count}
            </span>
            <span>
              <Icon name="comments" size={16} /> {t.comment_count}
            </span>
          </span>
        )}
      </div>
    </section>
  );
}

/** "今日の復習": what is waiting today, with one button to start. */
function ReviewPanel({ s }: { s: ReviewSummary }) {
  if (!s.has_cards) {
    return (
      <section class="next-tile review-panel review-panel-empty">
        <p class="next-label">
          <Icon name="review" size={18} />
          <L k="todayReview" inline />
        </p>
        <p class="next-text muted">
          <L k="reviewNoCards" />
        </p>
      </section>
    );
  }
  const waiting = s.due + s.new;
  return (
    <section class={`next-tile review-panel${waiting === 0 ? ' review-panel-done' : ''}`} aria-label="今日の復習 / Today's review">
      <p class="next-label">
        <Icon name="review" size={18} />
        <L k="todayReview" inline />
      </p>
      {waiting > 0 ? (
        <p class="review-big" lang="ja">
          <b>{waiting}</b> <L k="wordsUnit" inline />
        </p>
      ) : (
        <p class="review-big review-big-done" lang="ja">
          <Icon name="check" size={24} />
          <L k="reviewFinished" inline />
        </p>
      )}
      <p class="review-panel-counts" lang="ja">
        <span>
          <b>{s.due}</b> <L k="reviewCards" inline />
        </span>
        <span>
          <b>{s.new}</b> <L k="newWords" inline />
        </span>
        {s.streak > 0 && (
          <span>
            <b>{s.streak}</b> <L k="streakDays" inline />
          </span>
        )}
      </p>
      {waiting > 0 && (
        <div class="next-foot">
          <a class="btn btn-primary" href="/review">
            <L k="startReview" inline />
            <Icon name="next" size={18} />
          </a>
        </div>
      )}
    </section>
  );
}

const STEPS: { k: Key; hint: Key }[] = [
  { k: 'step1', hint: 'step1Hint' },
  { k: 'step2', hint: 'step2Hint' },
  { k: 'step3', hint: 'step3Hint' },
  { k: 'step4', hint: 'step4Hint' },
];

/**
 * はじめの一歩: four things to try in the first lesson. Each step ticks itself
 * from what the student has really done; the box goes away when all are done.
 */
function GettingStarted({ texts, reviewed, onHide }: { texts: TextItem[]; reviewed: boolean; onHide: () => void }) {
  const done = [
    texts.some((t) => t.first_opened_at),
    texts.some((t) => t.pin_count > 0),
    texts.some((t) => t.comment_count > 0),
    reviewed,
  ];
  const count = done.filter(Boolean).length;
  if (count === done.length) return null;
  const nextStep = done.indexOf(false);
  return (
    <section class="start surface" aria-label="はじめの一歩 / Getting started">
      <div class="start-head">
        <h2>
          <L k="gettingStarted" inline />
        </h2>
        <span class="start-count" lang="ja">
          {count} / {done.length}
        </span>
        <span class="start-actions">
          <a class="btn btn-small btn-quiet" href="/help">
            <Icon name="help" size={16} />
            <L k="seeHelp" inline />
          </a>
          <button type="button" class="btn btn-small btn-quiet" onClick={onHide} aria-label="閉じる / Hide">
            <Icon name="close" size={16} />
          </button>
        </span>
      </div>
      <div class="start-bar" aria-hidden="true">
        <span style={{ width: `${(count / done.length) * 100}%` }} />
      </div>
      <ol class="start-steps">
        {STEPS.map((s, i) => (
          <li key={s.k} class={done[i] ? 'done' : i === nextStep ? 'current' : ''}>
            <span class="start-mark" aria-hidden="true">
              {done[i] ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span class="start-body">
              <span class="start-title">
                <L k={s.k} inline />
                {done[i] && <span class="visually-hidden">（完了 / done）</span>}
              </span>
              {!done[i] && (
                <span class="start-hint" lang="ja">
                  {T[s.hint].ja}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TextList({ texts, editable = false }: { texts: TextItem[]; editable?: boolean }) {
  return (
    <ul class="text-list">
      {texts.map((t) => (
        <li key={t.id} class={editable ? 'text-row' : undefined}>
          <a class="text-item" href={`/read/${t.id}`}>
            <div class="text-item-main">
              <span class="text-item-title">
                {!t.first_opened_at && <span class="unread-dot" aria-hidden="true" />}
                {t.title}
              </span>
              {t.notes_ja && (
                <span class="text-item-notes" lang="ja">
                  {t.notes_ja.split('\n')[0]}
                </span>
              )}
            </div>
            <div class="text-item-meta">
              <span class={t.first_opened_at ? 'status status-reading' : 'status status-unread'}>
                {t.first_opened_at ? <L k="reading" inline /> : <L k="unread" inline />}
              </span>
              {t.above_b1 !== null && (
                <span
                  class="level-chip"
                  lang="ja"
                  title={`共通テストの範囲（A1〜B1）の単語 ${Math.round((t.within_b1 ?? 0) * 100)}% / Words in the A1–B1 range`}
                >
                  B2以上 {t.above_b1}語
                </span>
              )}
              <span class="counts">
                <span lang="ja" title="保存した単語 / Saved words">
                  <Icon name="words" size={15} /> {t.pin_count}
                </span>
                <span lang="ja" title="コメント / Comments">
                  <Icon name="comments" size={15} /> {t.comment_count}
                </span>
              </span>
              <span class="muted small text-item-date">{formatDate(t.created_at)}</span>
            </div>
          </a>
          {editable && (
            <a class="btn btn-small btn-quiet text-edit" href={`/readings/${t.id}`} aria-label={`編集 / Edit: ${t.title}`}>
              <span lang="ja">編集</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
