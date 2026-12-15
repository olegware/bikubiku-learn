import { useEffect, useState } from 'preact/hooks';
import { get, post } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { formatDate } from '../format';
import { navigate } from '../router';
import { Icon, type IconName } from '../components/Icon';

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
  student_count: number;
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
      <div class="stats">
        <Stat icon="classes" n={data.classes.filter((c) => !c.archived).length} label="Classes" />
        <Stat icon="students" n={data.student_count} label="Students" />
        <Stat icon="texts" n={data.texts.length} label="Texts" />
        <Stat
          icon="comments"
          n={data.question_count}
          label={data.question_count === 1 ? 'Question waiting for a reply' : 'Questions waiting for a reply'}
          href="/admin/reports#questions"
          alert={data.question_count > 0}
        />
      </div>

      <section class="section">
        <div class="section-head">
          <h1>Classes</h1>
          {archivedCount > 0 && (
            <label class="check">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived((e.target as HTMLInputElement).checked)} />
              Show archived ({archivedCount})
            </label>
          )}
        </div>
        {classes.length === 0 ? (
          <p class="empty">No classes yet. Create one below.</p>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Class</th>
                <th class="num">Students</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {classes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <a href={`/admin/classes/${c.id}`}>{c.name}</a>
                  </td>
                  <td class="num">{c.student_count}</td>
                  <td>{c.archived ? <span class="tag">Archived</span> : <span class="muted">Active</span>}</td>
                  <td class="quick">
                    {c.student_count === 1 && c.first_student_id ? (
                      <a href={`/admin/students/${c.first_student_id}`} title={`What ${c.first_student_name} did since the last lesson`}>
                        Before the lesson →
                      </a>
                    ) : (
                      <a href={`/admin/classes/${c.id}`}>Open class →</a>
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
          <p class="empty">No texts yet.</p>
        ) : (
          <table class="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Classes</th>
                <th title="Share of running words at A1–B1 (the 共通テスト range), and different words above B1">Word levels</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.texts.map((t) => (
                <tr key={t.id}>
                  <td>
                    <a href={`/admin/texts/${t.id}`}>{t.title}</a>
                  </td>
                  <td>{t.class_ids.length ? t.class_ids.map(className).join(', ') : <span class="muted">None</span>}</td>
                  <td class="small">
                    {t.within_b1 === null || t.above_b1 === null ? (
                      <span class="muted" title="Counted the next time the text is opened">—</span>
                    ) : (
                      <>
                        A1–B1 {Math.round(t.within_b1 * 100)}% · {t.above_b1} above B1
                      </>
                    )}
                  </td>
                  <td>{t.published ? <span class="tag tag-ok">Published</span> : <span class="tag">Draft</span>}</td>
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

/** One number at the top of the dashboard. */
function Stat({ icon, n, label, href, alert = false }: { icon: IconName; n: number; label: string; href?: string; alert?: boolean }) {
  const body = (
    <>
      <span class="stat-icon">
        <Icon name={icon} size={20} />
      </span>
      <span class="stat-text">
        <b>{n}</b>
        <span>{label}</span>
      </span>
    </>
  );
  return href ? (
    <a class={`stat${alert ? ' stat-alert' : ''}`} href={href}>
      {body}
    </a>
  ) : (
    <div class="stat">{body}</div>
  );
}
