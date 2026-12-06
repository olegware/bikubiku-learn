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
}

export function Home() {
  const { me } = useSession();
  const mode = useStudentMode();
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState('');
  // in student mode the instructor can look at one class's texts
  const query = me?.role === 'instructor' && mode.classId ? `?class=${mode.classId}` : '';

  useEffect(() => {
    setTexts(null);
    get<{ texts: TextItem[] }>(`/texts${query}`)
      .then((r) => setTexts(r.texts))
      .catch((e) => setError(e.message));
  }, [query]);

  const assigned = texts?.filter((t) => !t.personal) ?? [];
  const mine = texts?.filter((t) => t.personal) ?? [];

  return (
    <main class="page">
      {error && <ErrorBox message={error} />}
      {!texts && !error && <Loading />}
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
