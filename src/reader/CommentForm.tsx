import { useEffect, useRef, useState } from 'preact/hooks';
import { TAGS, T } from '../i18n';

export function CommentForm({
  initialBody = '',
  initialTag = '',
  quote,
  onSave,
  onCancel,
  autoFocus = true,
}: {
  initialBody?: string;
  initialTag?: string;
  quote?: string;
  onSave: (body: string, tag: string) => void;
  onCancel: () => void;
  autoFocus?: boolean;
}) {
  const [body, setBody] = useState(initialBody);
  const [tag, setTag] = useState(initialTag);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, []);

  const save = () => {
    if (body.trim()) onSave(body.trim(), tag);
  };

  return (
    <div
      class="comment-form"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          save();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      {quote && (
        <blockquote class="comment-quote" lang="en">
          {quote.length > 140 ? `${quote.slice(0, 140)}…` : quote}
        </blockquote>
      )}
      <textarea
        ref={ref}
        rows={3}
        maxLength={2000}
        placeholder={T.commentPlaceholder.ja}
        value={body}
        onInput={(e) => setBody((e.target as HTMLTextAreaElement).value)}
        aria-label="コメント / Comment"
      />
      <div class="tag-choices" role="radiogroup" aria-label="種類 / Type">
        {TAGS.map((t) => (
          <label key={t.value} class={`tag-choice tag-${t.value || 'none'}${tag === t.value ? ' selected' : ''}`}>
            <input type="radio" name="comment-tag" value={t.value} checked={tag === t.value} onChange={() => setTag(t.value)} />
            <span lang="ja">{T[t.key].ja}</span>
          </label>
        ))}
      </div>
      <p class="comment-visibility" lang="ja">
        {T.teacherCanRead.ja} <span class="en">{T.teacherCanRead.en}</span>
      </p>
      <div class="btn-group comment-actions">
        <button type="button" class="btn btn-primary btn-small" onClick={save} disabled={!body.trim()}>
          保存 <span class="en">Save</span>
        </button>
        <button type="button" class="btn btn-small" onClick={onCancel}>
          キャンセル <span class="en">Cancel</span>
        </button>
        <span class="kbd-hint">Ctrl/⌘ + Enter</span>
      </div>
    </div>
  );
}
