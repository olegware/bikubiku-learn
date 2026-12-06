import { useEffect, useRef, useState } from 'preact/hooks';
import { del, patch, post } from '../api';
import { formatDate, formatDateTime } from '../format';
import type { Reply } from '../reader/types';
import { L } from './Bi';

/** The teacher's replies, as a student sees them (Japanese first). New ones are marked. */
export function StudentReplies({ replies }: { replies?: Reply[] }) {
  if (!replies?.length) return null;
  return (
    <div class="replies">
      {replies.map((r) => (
        <div key={r.id} class={`reply${r.seen_at ? '' : ' reply-new'}`}>
          <div class="reply-meta">
            <span class="reply-label">
              <L k="teacherReply" inline />
            </span>
            {!r.seen_at && (
              <span class="reply-new-tag">
                <L k="newReply" inline />
              </span>
            )}
            <span class="muted small">{formatDate(r.updated_at || r.created_at)}</span>
          </div>
          <p class="reply-body">{r.body}</p>
        </div>
      ))}
    </div>
  );
}

/** The instructor's view of the replies on one comment: read, add, edit, delete (English UI). */
export function TeacherReplies({
  commentId,
  replies = [],
  onChange,
  startOpen = false,
}: {
  commentId: number;
  replies?: Reply[];
  onChange: (replies: Reply[]) => void;
  startOpen?: boolean;
}) {
  const [writing, setWriting] = useState(startOpen && replies.length === 0);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function add(body: string) {
    const r = await post<{ reply: Reply }>(`/admin/comments/${commentId}/replies`, { body });
    onChange([...replies, r.reply]);
    setWriting(false);
  }
  async function save(id: number, body: string) {
    const r = await patch<{ reply: Reply }>(`/admin/replies/${id}`, { body });
    onChange(replies.map((x) => (x.id === id ? r.reply : x)));
    setEditing(null);
  }
  async function remove(id: number) {
    if (!confirm('Delete this reply?')) return;
    try {
      await del(`/admin/replies/${id}`);
      onChange(replies.filter((x) => x.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div class="replies teacher-replies">
      {replies.map((r) =>
        editing === r.id ? (
          <ReplyForm key={r.id} initial={r.body} submitLabel="Save" onSubmit={(b) => save(r.id, b)} onCancel={() => setEditing(null)} />
        ) : (
          <div key={r.id} class="reply">
            <div class="reply-meta">
              <span class="reply-label">Your reply</span>
              <span class="muted small">
                {formatDateTime(r.updated_at || r.created_at)} · {r.seen_at ? `seen ${formatDate(r.seen_at)}` : 'not seen yet'}
              </span>
            </div>
            <p class="reply-body">{r.body}</p>
            <div class="btn-group">
              <button type="button" class="btn btn-small btn-quiet" onClick={() => setEditing(r.id)}>
                Edit
              </button>
              <button type="button" class="btn btn-small btn-quiet btn-danger-text" onClick={() => remove(r.id)}>
                Delete
              </button>
            </div>
          </div>
        ),
      )}
      {error && <p class="form-error">{error}</p>}
      {writing ? (
        <ReplyForm submitLabel="Send reply" onSubmit={add} onCancel={() => setWriting(false)} />
      ) : (
        <button type="button" class="btn btn-small" onClick={() => setWriting(true)}>
          {replies.length ? 'Reply again' : 'Reply'}
        </button>
      )}
    </div>
  );
}

function ReplyForm({
  initial = '',
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  submitLabel: string;
  onSubmit: (body: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [body, setBody] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <form
      class="reply-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim()) return;
        setBusy(true);
        setError('');
        try {
          await onSubmit(body.trim());
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <textarea
        rows={3}
        value={body}
        maxLength={2000}
        placeholder="Write a reply. The student sees it next to their comment."
        aria-label="Reply"
        onInput={(e) => setBody((e.target as HTMLTextAreaElement).value)}
        ref={box}
      />
      {error && <p class="form-error">{error}</p>}
      <div class="btn-group">
        <button type="submit" class="btn btn-small btn-primary" disabled={busy || !body.trim()}>
          {submitLabel}
        </button>
        <button type="button" class="btn btn-small btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
