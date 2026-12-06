import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { L } from '../components/Bi';
import { ErrorBox, Loading } from '../components/Status';
import { formatDate } from '../format';
import { TAG_LABEL } from '../reader/tags';
import type { Reply } from '../reader/types';
import { StudentReplies } from '../components/Replies';
import { refreshUnread } from '../unread';

interface Row {
  id: number;
  text_id: number;
  quote: string;
  body: string;
  tag: string;
  detached: number;
  created_at: number;
  updated_at: number;
  text_title: string;
  replies: Reply[];
}

export function MyComments() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [tag, setTag] = useState('all');

  useEffect(() => {
    get<{ comments: Row[] }>('/comments')
      .then((r) => {
        setRows(r.comments);
        refreshUnread(); // opening this page marks the replies as seen
      })
      .catch((e) => setError(e.message));
  }, []);

  const shown = rows?.filter((r) => tag === 'all' || r.tag === tag) ?? [];
  const newReplies = rows?.filter((r) => r.replies.some((x) => !x.seen_at)) ?? [];

  return (
    <main class="page">
      <h1 class="page-title">
        <L k="comments" />
      </h1>
      {error && <ErrorBox message={error} />}
      {!rows && !error && <Loading />}
      {newReplies.length > 0 && (
        <p class="notice">
          <L k="newReplies" inline />（{newReplies.length}）
        </p>
      )}
      {rows && rows.length > 0 && (
        <div class="filters">
          <label class="filter">
            <span lang="ja">種類</span>
            <select value={tag} onChange={(e) => setTag((e.target as HTMLSelectElement).value)}>
              <option value="all">すべて / All</option>
              <option value="">コメント / Comment</option>
              <option value="unclear">わからない / Don't understand</option>
              <option value="question">質問 / Question</option>
              <option value="memo">メモ / Note</option>
            </select>
          </label>
        </div>
      )}
      {rows && rows.length === 0 && (
        <p class="empty">
          <L k="noComments" />
        </p>
      )}
      <ul class="comment-list">
        {shown.map((c) => (
          <li key={c.id} class={`comment-row tag-${c.tag || 'none'}`}>
            <a class="comment-row-link" href={`/read/${c.text_id}?c=${c.id}`}>
              <span class="comment-row-text">{c.text_title}</span>
              <blockquote lang="en">{c.quote.length > 160 ? `${c.quote.slice(0, 160)}…` : c.quote}</blockquote>
            </a>
            <div class="comment-meta">
              <span class={`tag-badge tag-${c.tag || 'none'}`} lang="ja">
                {TAG_LABEL[c.tag] ?? 'コメント'}
              </span>
              {c.detached ? <span class="tag">外れたコメント</span> : null}
              <span class="muted small">{formatDate(c.updated_at || c.created_at)}</span>
            </div>
            <p class="comment-body" lang="ja">
              {c.body}
            </p>
            <StudentReplies replies={c.replies} />
          </li>
        ))}
      </ul>
    </main>
  );
}
