import { useEffect, useState } from 'preact/hooks';
import { get, post } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { formatDate } from '../format';
import { navigate } from '../router';
import { Pic } from '../components/Pic';

interface ClassRow {
  id: number;
  name: string;
  archived: number;
  student_count: number;
  first_student_id: number | null;
  first_student_name: string | null;
}
interface TextRow {
  id: number;
  title: string;
  published: number;
  version: number;
  created_at: number;
  updated_at: number;
  chars: number;
  class_ids: number[];
  within_b1: number | null;
  above_b1: number | null;
}
interface Overview {
  classes: ClassRow[];
  texts: TextRow[];
  question_count: number;
}

export function Dashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const load = () =>
    get<Overview>('/admin/overview')
      .then(setData)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  async function createClass(e: Event) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const r = await post<{ class: ClassRow }>('/admin/classes', { name: name.trim() });
      navigate(`/admin/classes/${r.class.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (error) return <main class="page"><ErrorBox message={error} onRetry={() => { setError(''); load(); }} /></main>;
  if (!data) return <main class="page"><Loading /></main>;

  const className = (id: number) => data.classes.find((c) => c.id === id)?.name ?? `#${id}`;
  const classes = data.classes.filter((c) => showArchived || !c.archived);
  const archivedCount = data.classes.filter((c) => c.archived).length;

  return (
    <main class="page page-wide">
      {data.question_count > 0 && (
        <p class="waiting">
          <Pic name="hamster" h={72} />
          <span>
            {data.question_count === 1 ? 'A student has a question for you.' : `Students have ${data.question_count} questions for you.`}{' '}
            <a href="/admin/reports#questions">{data.question_count === 1 ? 'Read it and reply' : 'Read them and reply'}</a>
          </span>
        </p>
      )}

      <section class="section">
        <div class="section-head">
          <h1>Classes</h1>
          {archivedCount > 0 && (
            <label class="check">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived((e.target as HTMLInputElement).checked)} />
              Show {archivedCount} archived
            </label>
          )}
        </div>
        {classes.length === 0 ? (
          <p class="empty">Name your first class below. It can be just one student.</p>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Class</th>
                <th class="num">Students</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <a href={`/admin/classes/${c.id}`}>{c.name}</a> {c.archived ? <span class="tag">Archived</span> : null}
                  </td>
                  <td class="num">{c.student_count}</td>
                  <td class="quick">
                    {c.student_count === 1 && c.first_student_id && (
                      <a href={`/admin/students/${c.first_student_id}`} title={`What ${c.first_student_name} did since the last lesson`}>
                        Before the lesson
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form class="inline-form" onSubmit={createClass}>
          <input
            placeholder="New class name, e.g. 2-A English"
            value={name}
            maxLength={100}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            aria-label="New class name"
          />
          <button class="btn" type="submit" disabled={!name.trim()}>
            Create class
          </button>
        </form>
      </section>

      <section class="section">
        <div class="section-head">
          <h1>Texts</h1>
          <a class="btn btn-primary" href="/admin/texts/new">
            New text
          </a>
        </div>
        {data.texts.length === 0 ? (
          <p class="empty">You have not added any texts yet.</p>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Classes</th>
                <th title="How much of the text is at A1 to B1, the 共通テスト range">Words up to B1</th>
                <th>Last changed</th>
              </tr>
            </thead>
            <tbody>
              {data.texts.map((t) => (
                <tr key={t.id}>
                  <td>
                    <a href={`/admin/texts/${t.id}`}>{t.title}</a> {t.published ? null : <span class="tag">Draft</span>}
                  </td>
                  <td>{t.class_ids.length ? t.class_ids.map(className).join(', ') : <span class="muted">No class yet</span>}</td>
                  <td title={t.within_b1 === null ? 'Counted the next time someone opens the text' : undefined}>
                    {t.within_b1 !== null && `${Math.round(t.within_b1 * 100)}%`}
                  </td>
                  <td class="muted">{formatDate(t.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}

