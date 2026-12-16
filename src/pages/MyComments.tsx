import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { J, jp, L } from '../components/Bi';
import { Empty, ErrorBox, Loading, PageHead } from '../components/Status';
import { isTouch } from '../device';
import { tx } from '../lang';
import { formatDay } from '../format';
import { tagLabel } from '../reader/tags';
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
    <main>
      <PageHead pic="bear">
        <L k="comments" inline />
      </PageHead>
      <div class="page">
        {error && <ErrorBox message={error} />}
        {!rows && !error && <Loading />}
        {newReplies.length > 0 && (
          <p class="notice">
            <L k="newReplies" inline />
          </p>
        )}
        {rows && rows.length > 0 && (
          <div class="filters">
            <select value={tag} onChange={(e) => setTag((e.target as HTMLSelectElement).value)} aria-label={tx('種類', 'Kind')}>
              <option value="all">{tx('すべて', 'All')}</option>
              <option value="question">{tagLabel('question')}</option>
              <option value="unclear">{tagLabel('unclear')}</option>
              <option value="memo">{tagLabel('memo')}</option>
              <option value="">{tx('そのほか', 'Others')}</option>
            </select>
          </div>
        )}
        {rows && rows.length === 0 && (
          <Empty pic="hamster">
            <p>
              <L k="noCommentsYet" />
            </p>
            <p class="muted">
              <J k={isTouch() ? 'noCommentsTouch' : 'noComments'} />
            </p>
          </Empty>
        )}
        <ul class="comment-list">
          {shown.map((c) => (
            <li key={c.id} class={`comment-row tag-${c.tag || 'none'}`}>
              <a class="comment-row-link" href={`/read/${c.text_id}?c=${c.id}`}>
                <blockquote lang="en">{c.quote.length > 160 ? `${c.quote.slice(0, 160)}…` : c.quote}</blockquote>
              </a>
              <p class="comment-body" lang="ja">
                {c.tag && <span class={`tag-badge tag-${c.tag}`}>{tagLabel(c.tag)}</span>}
                {jp(c.body)}
              </p>
              <StudentReplies replies={c.replies} />
              <p class="comment-meta">
                <span lang="en">{c.text_title}</span>
                <span>{formatDay(c.updated_at || c.created_at)}</span>
                {c.detached ? <J k="detachedComments" /> : null}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
