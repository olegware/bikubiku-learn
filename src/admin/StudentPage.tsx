import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { formatDateTime } from '../format';
import { Reader, type ReaderData } from '../reader/Reader';
import { LessonPrep } from './LessonPrep';

interface StudentData {
  student: { id: number; username: string; display_name: string; disabled: number; created_at: number; last_login_at: number | null };
  classes: { id: number; name: string; archived: number }[];
  texts: {
    id: number;
    title: string;
    published: number;
    first_opened_at: number | null;
    last_opened_at: number | null;
    pin_count: number;
    comment_count: number;
    personal: number;
  }[];
}

export function StudentPage({ id }: { id: string }) {
  const [data, setData] = useState<StudentData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    get<StudentData>(`/admin/students/${id}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [id]);
  if (!data) return <main class="page">{error ? <ErrorBox message={error} /> : <Loading />}</main>;
  const s = data.student;
  return (
    <main class="page page-wide">
      <p class="crumbs">
        <a href="/admin">Classes and texts</a>
        {data.classes.map((c) => (
          <a key={c.id} href={`/admin/classes/${c.id}`}>
            {c.name}
          </a>
        ))}
      </p>
      <h1 class="page-title">
        {s.display_name} {s.disabled ? <span class="tag">Disabled</span> : null}
      </h1>
      <p class="muted">
        <span class="mono">{s.username}</span> {s.last_login_at ? `last logged in ${formatDateTime(s.last_login_at)}` : 'has not logged in yet'}
      </p>
      <LessonPrep studentId={s.id} />
      <h2>All texts</h2>
      {data.texts.length === 0 ? (
        <p class="empty">Nothing yet. Texts you give their class will appear here.</p>
      ) : (
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Text</th>
                <th>First opened</th>
                <th>Last opened</th>
                <th class="num">Words saved</th>
                <th class="num">Comments</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.texts.map((t) => (
                <tr key={t.id}>
                  <td>
                    {t.title} {t.personal ? <span class="tag">Added by student</span> : !t.published && <span class="tag">Draft</span>}
                  </td>
                  <td class="muted">{t.first_opened_at ? formatDateTime(t.first_opened_at) : 'Not opened'}</td>
                  <td class="muted">{t.last_opened_at ? formatDateTime(t.last_opened_at) : ''}</td>
                  <td class="num">{t.pin_count}</td>
                  <td class="num">{t.comment_count}</td>
                  <td class="quick">
                    {t.personal ? (
                      <a class="btn btn-small" href={`/admin/view?user=${s.id}&text=${t.id}`}>
                        Open
                      </a>
                    ) : (
                      (t.pin_count > 0 || t.comment_count > 0) && (
                        <a class="btn btn-small" href={`/admin/view?user=${s.id}&text=${t.id}`}>
                          See their notes
                        </a>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

/** Read-only view of one student's pins and comments on a text. */
export function StudentView({ query }: { query: URLSearchParams }) {
  const user = Number(query.get('user'));
  const text = Number(query.get('text'));
  const focus = Number(query.get('c')) || undefined;
  const [name, setName] = useState('');
  return (
    <Reader
      key={`${user}-${text}`}
      readOnly
      canReply
      focusComment={focus}
      backHref={`/admin/students/${user}`}
      load={async () => {
        const d = await get<ReaderData & { student: { display_name: string; username: string } }>(`/admin/view?user_id=${user}&text_id=${text}`);
        setName(`${d.student.display_name} (${d.student.username})`);
        return d;
      }}
      banner={
        <div class="preview-banner">
          You are looking at {name || 'your student'}’s copy of this text. You can reply to their comments in the panel.
        </div>
      }
    />
  );
}
