import { useEffect, useState } from 'preact/hooks';
import { del, get, patch, post, put } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { downloadCsv, formatDateTime } from '../format';

interface Student {
  id: number;
  username: string;
  display_name: string;
  disabled: number;
  own_password: number;
  last_login_at: number | null;
  texts_opened: number;
  reading_count: number;
  pin_count: number;
  comment_count: number;
  class_ids: number[];
}
interface ClassInfo {
  id: number;
  name: string;
  archived: number;
}
interface ClassData {
  class: ClassInfo;
  students: Student[];
  texts: { id: number; title: string; published: number }[];
}

export function ClassPage({ id }: { id: string }) {
  const [data, setData] = useState<ClassData | null>(null);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [one, setOne] = useState('');
  const [bulk, setBulk] = useState('');
  const [count, setCount] = useState('');
  const [created, setCreated] = useState<{ id: number; username: string; display_name: string }[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // once a class has students, the "add students" forms open from a button
  const [adding, setAdding] = useState(false);

  const load = () =>
    Promise.all([get<ClassData>(`/admin/classes/${id}`), get<{ classes: ClassInfo[] }>('/admin/overview')])
      .then(([d, o]) => {
        const collator = new Intl.Collator('ja', { numeric: true, sensitivity: 'base' });
        d.students.sort((a, b) => collator.compare(a.display_name, b.display_name));
        setData(d);
        setClasses(o.classes);
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, [id]);

  async function run(fn: () => Promise<unknown>, success?: string) {
    setBusy(true);
    setError('');
    try {
      await fn();
      if (success) setMsg(success);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function addStudents(body: { names?: string[]; count?: number }) {
    await run(async () => {
      const r = await post<{ students: typeof created }>(`/admin/classes/${id}/students`, body);
      setCreated(r.students);
      setOne('');
      setBulk('');
      setCount('');
    }, '');
  }

  if (error && !data) return <main class="page"><ErrorBox message={error} /></main>;
  if (!data) return <main class="page"><Loading /></main>;
  const c = data.class;
  const others = classes.filter((x) => x.id !== c.id && !x.archived);

  function exportRoster() {
    const name = (cid: number) => classes.find((x) => x.id === cid)?.name ?? cid;
    downloadCsv(`${c.name} roster.csv`, [
      ['Display name', 'Username', 'Status', 'Last login', 'Texts opened', 'Pins', 'Comments', 'Classes'],
      ...data!.students.map((s) => [
        s.display_name,
        s.username,
        s.disabled ? 'disabled' : 'active',
        formatDateTime(s.last_login_at),
        s.texts_opened,
        s.pin_count,
        s.comment_count,
        s.class_ids.map(name).join('; '),
      ]),
    ]);
  }

  const showAdd = adding || data.students.length === 0;

  const bulkNames = bulk
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <main class="page page-wide">
      <p class="crumbs">
        <a href="/admin">Classes and texts</a>
      </p>
      <div class="section-head">
        {renaming ? (
          <form
            class="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => patch(`/admin/classes/${id}`, { name: newName }), 'Class renamed.').then(() => setRenaming(false));
            }}
          >
            <input value={newName} maxLength={100} onInput={(e) => setNewName((e.target as HTMLInputElement).value)} aria-label="Class name" />
            <button class="btn btn-primary" type="submit" disabled={!newName.trim()}>
              Save
            </button>
            <button class="btn" type="button" onClick={() => setRenaming(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <h1>
            {c.name} {c.archived ? <span class="tag">Archived</span> : null}
          </h1>
        )}
        <div class="btn-group">
          {!renaming && (
            <button
              class="btn"
              type="button"
              onClick={() => {
                setNewName(c.name);
                setRenaming(true);
              }}
            >
              Rename
            </button>
          )}
          <button class="btn" type="button" disabled={busy} onClick={() => run(() => patch(`/admin/classes/${id}`, { archived: !c.archived }), c.archived ? 'Class restored.' : 'Class archived.')}>
            {c.archived ? 'Restore' : 'Archive'}
          </button>
          <a class="btn" href={`/admin/classes/${id}/slips`}>
            Print login slips
          </a>
          <button class="btn" type="button" onClick={exportRoster} disabled={data.students.length === 0}>
            Download as CSV
          </button>
        </div>
      </div>

      {msg && (
        <p class="notice" role="status">
          {msg}
        </p>
      )}
      {error && <ErrorBox message={error} />}

      {created.length > 0 && (
        <section class="section created">
          <div class="section-head">
            <h2>Added {created.length} student{created.length === 1 ? '' : 's'}</h2>
            <div class="btn-group">
              <a class="btn btn-primary" href={`/admin/classes/${id}/slips?ids=${created.map((s) => s.id).join(',')}`}>
                {created.length === 1 ? 'Print the slip' : `Print slips for these ${created.length}`}
              </a>
              <button class="btn" type="button" onClick={() => setCreated([])}>
                Done
              </button>
            </div>
          </div>
          <table class="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Username</th>
              </tr>
            </thead>
            <tbody>
              {created.map((s) => (
                <tr key={s.id}>
                  <td>{s.display_name}</td>
                  <td class="mono">{s.username}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section class="section">
        <div class="section-head">
          <h2>Students ({data.students.length})</h2>
          <div class="btn-group">
            {data.students.length > 0 && (
              <button class="btn" type="button" aria-expanded={showAdd} aria-controls="add-students" onClick={() => setAdding(!adding)}>
                Add students
              </button>
            )}
            {data.students.length === 1 && (
              <a class="btn btn-primary" href={`/admin/students/${data.students[0].id}`}>
                Before the lesson
              </a>
            )}
          </div>
        </div>
        {data.students.length > 1 && <p class="muted">Click a name to see what that student has been doing.</p>}
        {data.students.length === 0 ? (
          <p class="empty">Nobody here yet. Add your students below.</p>
        ) : (
          <div class="table-wrap">
            <table class="table roster">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Last login</th>
                  <th class="num">Texts opened</th>
                  <th class="num" title="Texts the student added themselves">Own texts</th>
                  <th class="num">Words saved</th>
                  <th class="num">Comments</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <>
                    <tr key={s.id} class={s.disabled ? 'row-disabled' : ''}>
                      <td>
                        <a href={`/admin/students/${s.id}`} title="What this student did since the last lesson">
                          {s.display_name}
                        </a>{' '}
                        {s.disabled ? <span class="tag">Disabled</span> : null}
                      </td>
                      <td class="mono">{s.username}</td>
                      <td class="muted">{formatDateTime(s.last_login_at)}</td>
                      <td class="num">{s.texts_opened}</td>
                      <td class="num">{s.reading_count}</td>
                      <td class="num">{s.pin_count}</td>
                      <td class="num">{s.comment_count}</td>
                      <td class="quick">
                        <button class="btn btn-small" type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                          {open === s.id ? 'Close' : 'Manage'}
                        </button>
                      </td>
                    </tr>
                    {open === s.id && (
                      <tr class="manage-row">
                        <td colSpan={8}>
                          <ManageStudent student={s} classId={c.id} others={others} run={run} onDeleted={() => setOpen(null)} />
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showAdd && (
        <section class="section admin-grid" id="add-students">
          <div class="admin-box">
            <h2>Add one student</h2>
            <form
              class="form"
              onSubmit={(e) => {
                e.preventDefault();
                if (one.trim()) addStudents({ names: [one.trim()] });
              }}
            >
              <label class="field">
                <span class="label">Name or nickname</span>
                <input value={one} maxLength={100} onInput={(e) => setOne((e.target as HTMLInputElement).value)} placeholder="e.g. Sato Aiko" />
              </label>
              <div>
                <button class="btn btn-primary" type="submit" disabled={busy || !one.trim()}>
                  Add student
                </button>
              </div>
            </form>
          </div>
          <div class="admin-box">
            <h2>Add many students</h2>
            <form
              class="form"
              onSubmit={(e) => {
                e.preventDefault();
                if (count.trim()) addStudents({ count: Number(count) });
                else if (bulkNames.length) addStudents({ names: bulkNames });
              }}
            >
              <label class="field">
                <span class="label">Paste names, one per line</span>
                <textarea rows={5} value={bulk} onInput={(e) => setBulk((e.target as HTMLTextAreaElement).value)} disabled={!!count.trim()} />
              </label>
              <label class="field">
                <span class="label">Or type how many you need, and they will be named Student 01, Student 02 and so on</span>
                <input type="number" min={1} max={200} value={count} onInput={(e) => setCount((e.target as HTMLInputElement).value)} disabled={bulkNames.length > 0} style={{ maxWidth: '140px' }} />
              </label>
              <div>
                <button class="btn btn-primary" type="submit" disabled={busy || (!bulkNames.length && !count.trim())}>
                  {count.trim() ? `Add ${count} students` : `Add ${bulkNames.length || ''} students`}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <section class="section">
        <h2>Texts for this class</h2>
        {data.texts.length === 0 ? (
          <p class="empty">
            No texts yet. <a href="/admin/texts/new">Add one</a> and tick this class.
          </p>
        ) : (
          <ul class="class-texts">
            {data.texts.map((t) => (
              <li key={t.id}>
                <span>
                  <a href={`/admin/texts/${t.id}`}>{t.title}</a> {t.published ? null : <span class="tag">Draft</span>}
                </span>
                <a class="class-text-report" href={`/admin/reports?text=${t.id}&class=${c.id}`}>
                  See report
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function ManageStudent({
  student: s,
  classId,
  others,
  run,
  onDeleted,
}: {
  student: Student;
  classId: number;
  others: ClassInfo[];
  run: (fn: () => Promise<unknown>, success?: string) => Promise<void>;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(s.display_name);
  const [target, setTarget] = useState(others[0]?.id ?? 0);
  const [password, setPassword] = useState('');

  async function remove() {
    const impact = await get<{ pins: number; comments: number; texts_opened: number; readings: number }>(`/admin/students/${s.id}/impact`);
    const ok = confirm(
      `Delete ${s.display_name} (${s.username})?\n\nThis permanently deletes their account, ${impact.readings} text(s) they added themselves, ${impact.pins} saved word(s), ${impact.comments} comment(s) and reading progress for ${impact.texts_opened} text(s). This cannot be undone.\n\nTo keep their data, choose "Disable" instead.`,
    );
    if (!ok) return;
    await run(() => del(`/admin/students/${s.id}`), `${s.display_name} was deleted.`);
    onDeleted();
  }

  return (
    <div class="manage">
      <form
        class="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => patch(`/admin/students/${s.id}`, { display_name: name }), 'Name saved.');
        }}
      >
        <input value={name} maxLength={100} onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-label="Display name" />
        <button class="btn" type="submit" disabled={!name.trim() || name === s.display_name}>
          Save name
        </button>
      </form>
      <form
        class="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => put(`/admin/students/${s.id}/password`, { password }), `${s.display_name} has their own password now. If they were logged in, they need to log in again.`).then(() => setPassword(''));
        }}
      >
        <input
          value={password}
          minLength={6}
          maxLength={100}
          placeholder={s.own_password ? 'New password (6 characters or more)' : 'Their own password (6 characters or more)'}
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
          aria-label="Their own password"
        />
        <button class="btn" type="submit" disabled={password.trim().length < 6}>
          Set password
        </button>
        {!!s.own_password && (
          <button class="btn" type="button" onClick={() => run(() => put(`/admin/students/${s.id}/password`, { password: null }), 'Back to the password everyone uses.')}>
            Use the shared password
          </button>
        )}
      </form>
      {others.length > 0 && (
        <div class="inline-form">
          <select value={target} onChange={(e) => setTarget(Number((e.target as HTMLSelectElement).value))} aria-label="Other class">
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <button class="btn" type="button" onClick={() => run(() => post(`/admin/students/${s.id}/classes`, { class_id: target }), 'Added to the other class.')}>
            Add to class
          </button>
          <button
            class="btn"
            type="button"
            onClick={() => run(() => post(`/admin/students/${s.id}/classes`, { class_id: target, from_class_id: classId }), 'Moved to the other class.')}
          >
            Move to class
          </button>
        </div>
      )}
      <div class="btn-group">
        <button class="btn" type="button" onClick={() => run(() => patch(`/admin/students/${s.id}`, { disabled: !s.disabled }), s.disabled ? 'Enabled.' : 'Disabled. They can no longer log in. Nothing has been deleted.')}>
          {s.disabled ? 'Enable' : 'Disable'}
        </button>
        <button
          class="btn"
          type="button"
          onClick={() => {
            if (confirm(`Give ${s.display_name} a new username? "${s.username}" will stop working straight away. Their words and comments stay.`)) {
              run(async () => {
                const r = await post<{ username: string }>(`/admin/students/${s.id}/new-username`);
                alert(`New username for ${s.display_name}: ${r.username}`);
              }, 'Done. Print a new slip for them.');
            }
          }}
        >
          New username
        </button>
        {s.class_ids.length > 1 && (
          <button class="btn" type="button" onClick={() => run(() => del(`/admin/students/${s.id}/classes/${classId}`), 'Removed from this class.')}>
            Remove from this class
          </button>
        )}
        <a class="btn" href={`/admin/classes/${classId}/slips?ids=${s.id}`}>
          Print slip
        </a>
        <button class="btn btn-danger" type="button" onClick={remove}>
          Delete
        </button>
      </div>
    </div>
  );
}
