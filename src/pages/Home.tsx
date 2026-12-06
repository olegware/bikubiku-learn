import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { L } from '../components/Bi';
import { Loading, ErrorBox } from '../components/Status';
import { formatDate } from '../format';
import { useSession } from '../session';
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

export function Home() {
  const { me } = useSession();
  const mode = useStudentMode();
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState('');
  // in student mode the instructor can look at one class's texts
  const query = me?.role === 'instructor' && mode.classId ? `?class=${mode.classId}` : '';

  const [review, setReview] = useState<ReviewSummary | null>(null);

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
    <main class="page">
      {error && <ErrorBox message={error} />}
      {!texts && !error && <Loading />}
      {review && <ReviewPanel s={review} />}
      {texts && (
        <>
          <section class="section">
            <h1 class="page-title">
              <L k="fromTeacher" inline />
            </h1>
            {assigned.length === 0 ? (
              <p class="empty">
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
                ＋ <L k="addReading" inline />
              </a>
            </div>
            {mine.length === 0 ? (
              <p class="empty">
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

interface ReviewSummary {
  due: number;
  new: number;
  done_today: number;
  streak: number;
  has_cards: boolean;
}

/** "今日の復習": what is waiting today, with one button to start. */
function ReviewPanel({ s }: { s: ReviewSummary }) {
  if (!s.has_cards) {
    return (
      <p class="review-panel review-panel-empty muted small">
        <L k="reviewNoCards" />
      </p>
    );
  }
  const waiting = s.due + s.new;
  return (
    <section class="review-panel" aria-label="今日の復習 / Today's review">
      <div class="review-panel-main">
        <h2>
          <L k="todayReview" inline />
        </h2>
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
      </div>
      {waiting > 0 ? (
        <a class="btn btn-primary" href="/review">
          <L k="startReview" inline />
        </a>
      ) : (
        <span class="muted small" lang="ja">
          <L k="reviewFinished" inline />
        </span>
      )}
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
              <span class="text-item-title">{t.title}</span>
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
                <span lang="ja">単語 {t.pin_count}</span>
                <span lang="ja">コメント {t.comment_count}</span>
              </span>
              <span class="muted small">{formatDate(t.created_at)}</span>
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
