import { useEffect, useRef, useState } from 'preact/hooks';
import { J, jp, L } from '../components/Bi';
import { Icon } from '../components/Icon';
import { isTouch } from '../device';
import type { ResultEntry } from '../dict/lookup';
import { t, tip, both } from '../i18n';
import { tx } from '../lang';
import { CommentForm } from './CommentForm';
import { smooth } from './dom';
import { EntryView, Level } from './EntryView';
import { tagLabel } from './tags';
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
    <aside class={`panel${p.open ? ' panel-open' : ''}`} aria-label={tx('単語とコメント', 'Words and comments')}>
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
          <L k="tabWords" inline /> <span class="count">{attached.length}</span>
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
          <L k="tabComments" inline /> <span class="count">{attachedC.length}</span>
        </button>
        <button type="button" class="panel-close icon-btn" aria-label={t('close')} title={tip('close')} onClick={() => p.setOpen(false)}>
          <Icon name="close" size={20} />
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
                  <J k={isTouch() ? 'noPinsTouch' : 'noPins'} />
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
                  <J k="detachedHelp" />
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
                  <J k={isTouch() ? 'noCommentsTouch' : 'noComments'} />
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
                  <J k="detachedHelp" />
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
          <button type="button" class="icon-btn unpin" title={tip('unpin')} aria-label={tx(`${pin.lemma} を削除`, `Remove ${pin.lemma}`)} onClick={() => p.onUnpin(pin)}>
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
      {open && (
        <div class="card-body">
          {entry ? <EntryView e={entry} inCard /> : <p lang="ja">{jp(pin.meaning)}</p>}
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
          <p class="comment-body" lang="ja">
            {c.tag && <span class={`tag-badge tag-${c.tag}`}>{tagLabel(c.tag)}</span>}
            {jp(c.body)}
          </p>
          {p.canReply ? (
            <TeacherReplies commentId={c.id} replies={c.replies} onChange={(r) => p.onRepliesChange?.(c, r)} startOpen={active && c.tag === 'question'} />
          ) : (
            <StudentReplies replies={c.replies} />
          )}
          {!p.readOnly && (
            <div class="btn-group">
              <button type="button" class="link-btn" onClick={() => p.onEditComment(c)}>
                <J k="edit" />
              </button>
              <button
                type="button"
                class="link-btn danger"
                onClick={() => {
                  if (confirm(both('confirmDelete'))) p.onDeleteComment(c);
                }}
              >
                <J k="delete" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
