import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { L } from '../components/Bi';
import { Loading, ErrorBox } from '../components/Status';
import { formatDate } from '../format';

interface TextItem {
  id: number;
  title: string;
  notes_ja: string;
  created_at: number;
  first_opened_at: number | null;
  last_opened_at: number | null;
  pin_count: number;
  comment_count: number;
}

export function Home() {
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    get<{ texts: TextItem[] }>('/texts')
      .then((r) => setTexts(r.texts))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <main class="page">
      <h1 class="page-title">
        <L k="myTexts" />
      </h1>
      {error && <ErrorBox message={error} />}
      {!texts && !error && <Loading />}
      {texts && texts.length === 0 && (
        <p class="empty">
          <L k="noTexts" />
        </p>
      )}
      {texts && texts.length > 0 && (
        <ul class="text-list">
          {texts.map((t) => (
            <li key={t.id}>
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
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
