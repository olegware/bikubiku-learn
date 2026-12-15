import { useEffect, useRef, useState } from 'preact/hooks';
import { L } from '../components/Bi';
import type { ResultEntry } from '../dict/lookup';
import { formatDate } from '../format';
import { CommentForm } from './CommentForm';
import { smooth } from './dom';
import { EntryView, Level } from './EntryView';
import { TAG_LABEL } from './tags';
import type { Comment, Pin, Reply } from './types';
import { StudentReplies, TeacherReplies } from '../components/Replies';
import { TourDemo } from './Tour';

export type Tab = 'words' | 'comments';

export interface PanelProps {
  tab: Tab;
  setTab: (t: Tab) => void;
  open: boolean; // bottom sheet expanded (phones)
  setOpen: (o: boolean) => void;
  pins: Pin[];
  comments: Comment[];
  activePin: number | null;
  activeComment: number | null;
  editingComment: number | null;
  readOnly: boolean;
  entryFor: (pin: Pin) => ResultEntry | null;
  onPinClick: (pin: Pin) => void;
  onUnpin: (pin: Pin) => void;
  onCommentClick: (c: Comment) => void;
  onEditComment: (c: Comment | null) => void;
  onSaveComment: (c: Comment, body: string, tag: string) => void;
  onDeleteComment: (c: Comment) => void;
  status?: string;
  /** Instructor's read-only view of a student: show reply controls. */
  canReply?: boolean;
  onRepliesChange?: (c: Comment, replies: Reply[]) => void;
}

export function SidePanel(p: PanelProps) {
  const attached = p.pins.filter((x) => !x.detached).sort((a, b) => a.start - b.start);
  const detachedPins = p.pins.filter((x) => x.detached);
  const attachedC = p.comments.filter((x) => !x.detached).sort((a, b) => a.start - b.start || a.end - b.end);
  const detachedC = p.comments.filter((x) => x.detached);

  return (
    <aside class={`panel${p.open ? ' panel-open' : ''}`} aria-label="単語とコメント / Words and comments">
      <div class="panel-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={p.tab === 'words'}
          class={p.tab === 'words' ? 'panel-tab active' : 'panel-tab'}
          onClick={() => {
            p.setTab('words');
            if (!p.open || p.tab === 'words') p.setOpen(!p.open || p.tab !== 'words');
          }}
        >
          <span lang="ja">単語</span> <span class="en">Words</span> <span class="count">{attached.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={p.tab === 'comments'}
          class={p.tab === 'comments' ? 'panel-tab active' : 'panel-tab'}
          onClick={() => {
            p.setTab('comments');
            if (!p.open || p.tab === 'comments') p.setOpen(!p.open || p.tab !== 'comments');
          }}
        >
          <span lang="ja">コメント</span> <span class="en">Comments</span> <span class="count">{attachedC.length}</span>
        </button>
        <button type="button" class="panel-close icon-btn" aria-label="閉じる / Close" onClick={() => p.setOpen(false)}>
          ×
        </button>
      </div>
      {p.status && <div class="panel-status">{p.status}</div>}
      <div class="panel-body">
        {p.tab === 'words' ? (
          <>
            {attached.length === 0 && detachedPins.length === 0 && (
              <div class="panel-empty">
                {!p.readOnly && <TourDemo kind="pin" />}
                <p>
                  <L k="noPins" />
                </p>
              </div>
            )}
            {attached.map((pin) => (
              <PinCard key={pin.id} pin={pin} {...p} />
            ))}
            {detachedPins.length > 0 && (
              <div class="detached">
                <h3 class="detached-title">
                  <L k="detachedPins" inline />
                </h3>
                <p class="detached-help">
                  <L k="detachedHelp" />
                </p>
                {detachedPins.map((pin) => (
                  <PinCard key={pin.id} pin={pin} {...p} />
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {attachedC.length === 0 && detachedC.length === 0 && (
              <div class="panel-empty">
                {!p.readOnly && <TourDemo kind="comment" />}
                <p>
                  <L k="noComments" />
                </p>
              </div>
            )}
            {attachedC.map((c) => (
              <CommentCard key={c.id} c={c} {...p} />
            ))}
            {detachedC.length > 0 && (
              <div class="detached">
                <h3 class="detached-title">
                  <L k="detachedComments" inline />
                </h3>
                <p class="detached-help">
                  <L k="detachedHelp" />
                </p>
                {detachedC.map((c) => (
                  <CommentCard key={c.id} c={c} {...p} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function PinCard({ pin, ...p }: { pin: Pin } & PanelProps) {
  const active = p.activePin === pin.id;
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (active) {
      setOpen(true);
      ref.current?.scrollIntoView({ block: 'nearest', behavior: smooth() });
    }
  }, [active, p.activePin]);
  const entry = open ? p.entryFor(pin) : null;
  return (
    <div ref={ref} class={`card pin-card${active ? ' active' : ''}${pin.detached ? ' is-detached' : ''}`} data-pin-card={pin.id}>
      <div class="card-head">
        <button
          type="button"
          class="card-toggle"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
            if (!pin.detached) p.onPinClick(pin);
          }}
        >
          <span class="card-word" lang="en">
            {pin.lemma}
          </span>
          <Level level={pin.level} />
          {!open && (
            <span class="card-meaning" lang="ja">
              {pin.meaning}
            </span>
          )}
        </button>
        {!p.readOnly && (
          <button type="button" class="icon-btn unpin" title="外す / Remove" aria-label={`${pin.lemma} を外す`} onClick={() => p.onUnpin(pin)}>
            ×
          </button>
        )}
      </div>
      {open && (
        <div class="card-body">
          {entry ? <EntryView e={entry} inCard /> : <p lang="ja">{pin.meaning}</p>}
          {pin.sentence && (
            <p class="card-sentence" lang="en">
              {pin.sentence}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function CommentCard({ c, ...p }: { c: Comment } & PanelProps) {
  const active = p.activeComment === c.id;
  const editing = p.editingComment === c.id;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', behavior: smooth() });
  }, [active, p.activeComment]);
  return (
    <div ref={ref} class={`card comment-card tag-${c.tag || 'none'}${active ? ' active' : ''}`} data-comment-card={c.id}>
      <button type="button" class="comment-card-quote" onClick={() => !c.detached && p.onCommentClick(c)} lang="en">
        {c.quote.length > 120 ? `${c.quote.slice(0, 120)}…` : c.quote}
      </button>
      {editing ? (
        <CommentForm
          initialBody={c.body}
          initialTag={c.tag}
          onSave={(body, tag) => p.onSaveComment(c, body, tag)}
          onCancel={() => p.onEditComment(null)}
        />
      ) : (
        <>
          <div class="comment-meta">
            <span class={`tag-badge tag-${c.tag || 'none'}`} lang="ja">
              {TAG_LABEL[c.tag] ?? 'コメント'}
            </span>
            <span class="muted small">{formatDate(c.updated_at || c.created_at)}</span>
          </div>
          <p class="comment-body" lang="ja">
            {c.body}
          </p>
          {p.canReply ? (
            <TeacherReplies commentId={c.id} replies={c.replies} onChange={(r) => p.onRepliesChange?.(c, r)} startOpen={active && c.tag === 'question'} />
          ) : (
            <StudentReplies replies={c.replies} />
          )}
          {!p.readOnly && (
            <div class="btn-group">
              <button type="button" class="btn btn-small btn-quiet" onClick={() => p.onEditComment(c)}>
                編集 <span class="en">Edit</span>
              </button>
              <button
                type="button"
                class="btn btn-small btn-quiet btn-danger-text"
                onClick={() => {
                  if (confirm('このコメントを削除しますか？ / Delete this comment?')) p.onDeleteComment(c);
                }}
              >
                削除 <span class="en">Delete</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
