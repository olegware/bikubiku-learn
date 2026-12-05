import { get } from '../api';
import { Reader, type ReaderData } from '../reader/Reader';
import { useSession } from '../session';

export function ReadPage({ id, focus }: { id: string; focus?: number }) {
  const { me } = useSession();
  const instructor = me?.role === 'instructor';
  return (
    <Reader
      key={id}
      load={() => get<ReaderData>(`/texts/${encodeURIComponent(id)}`)}
      backHref={instructor ? `/admin/texts/${id}` : '/'}
      focusComment={focus}
      banner={
        instructor ? (
          <div class="preview-banner">
            Instructor preview — this is what students see. Your own pins and comments here are private.{' '}
            <a href={`/admin/texts/${id}`}>Back to the editor</a>
          </div>
        ) : null
      }
    />
  );
}
