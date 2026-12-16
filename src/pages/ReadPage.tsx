import { get } from '../api';
import { Reader, type ReaderData } from '../reader/Reader';
import { useSession } from '../session';
import { useStudentMode } from '../studentMode';
import { refreshUnread } from '../unread';
import { tx } from '../lang';

export function ReadPage({ id, focus }: { id: string; focus?: number }) {
  const { me } = useSession();
  const mode = useStudentMode();
  // "Preview as student" from the text editor; in student mode the instructor
  // gets the plain student view instead
  const preview = me?.role === 'instructor' && !mode.on;
  return (
    <Reader
      key={id}
      load={async () => {
        const data = await get<ReaderData>(`/texts/${encodeURIComponent(id)}`);
        refreshUnread(); // opening the text marked its replies as seen
        return data;
      }}
      backHref={preview ? `/admin/texts/${id}` : '/'}
      focusComment={focus}
      canStoreProfile={(text) => me?.role === 'instructor' || (!!me && text.owner_id === me.id)}
      tools={(text) =>
        me && text.owner_id === me.id ? (
          <a class="btn btn-small" href={`/readings/${text.id}`} title="Edit this text">
            {tx('編集', 'Edit')}
          </a>
        ) : null
      }
      banner={
        preview ? (
          <div class="preview-banner">
            This is how students see the text. Anything you save or write here stays private.{' '}
            <a href={`/admin/texts/${id}`}>Back to the editor</a>
          </div>
        ) : null
      }
    />
  );
}
