import { useEffect, useMemo, useState } from 'preact/hooks';
import { del, get, post, put } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { formatDateTime } from '../format';
import { navigate } from '../router';
import { MAX_TEXT_CHARS, parseText } from '../../shared/textformat';
import { countAndSave, useTextProfile } from '../dict/useProfile';
import { TeacherProfile } from '../components/LevelProfile';

interface ClassInfo {
  id: number;
  name: string;
  archived: number;
}
interface TextRow {
  id: number;
  title: string;
  notes_ja: string;
  body: string;
  version: number;
  published: number;
  created_at: number;
  updated_at: number;
  profile_text_version: number | null;
  profile_dict_version: string | null;
}
interface Loaded {
  text: TextRow;
  class_ids: number[];
  stats: { pins: number; comments: number; readers: number };
}

export function TextEditor({ id }: { id?: string }) {
  const isNew = !id;
  const [classes, setClasses] = useState<ClassInfo[] | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [body, setBody] = useState('');
  const [classIds, setClassIds] = useState<number[]>([]);
  const [published, setPublished] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    get<{ classes: ClassInfo[] }>('/admin/overview')
      .then((o) => setClasses(o.classes))
      .catch((e) => setError(e.message));
    if (id) {
      get<Loaded>(`/admin/texts/${id}`)
        .then((d) => {
          setLoaded(d);
          setTitle(d.text.title);
          setNotes(d.text.notes_ja);
          setBody(d.text.body);
          setClassIds(d.class_ids);
          setPublished(!!d.text.published);
          setDirty(false);
        })
        .catch((e) => setError(e.message));
    }
  }, [id]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const plain = useMemo(() => parseText(body).plain, [body]);
  const plainLength = plain.length;
  const tooLong = plainLength > MAX_TEXT_CHARS;
  const { profile, loading: profiling } = useTextProfile(plain, 500);

  // keep the stored word-level summary (shown in lists) current
  useEffect(() => {
    if (loaded) void countAndSave(loaded.text.id, loaded.text.version, parseText(loaded.text.body).plain, {
      text_version: loaded.text.profile_text_version,
      dict_version: loaded.text.profile_dict_version,
    });
  }, [loaded?.text.id, loaded?.text.version]);
  const change = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setDirty(true);
    setMsg('');
  };

  async function save(e?: Event) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    const payload = { title, notes_ja: notes, body, class_ids: classIds, published };
    try {
      if (isNew) {
        const r = await post<{ id: number }>('/admin/texts', payload);
        setDirty(false);
        void countAndSave(r.id, 1, plain);
        navigate(`/admin/texts/${r.id}`, true);
      } else {
        const r = await put<{ changed: boolean; reanchor: { kept: number; moved: number; detached: number } }>(`/admin/texts/${id}`, payload);
        setDirty(false);
        const a = r.reanchor;
        const total = a.kept + a.moved + a.detached;
        setMsg(
          r.changed && total > 0
            ? a.detached > 0
              ? `Saved. ${a.detached} saved word${a.detached === 1 ? '' : 's'} or comment${a.detached === 1 ? '' : 's'} lost ${a.detached === 1 ? 'its' : 'their'} place because you changed the words around ${a.detached === 1 ? 'it' : 'them'}. Students can still see them in a list.`
              : "Saved. Students' words and comments are still in the right places."
            : 'Saved.',
        );
        const d = await get<Loaded>(`/admin/texts/${id}`);
        setLoaded(d);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!/\.(txt|md|markdown)$/i.test(file.name)) {
      setError('Please choose a .txt or .md file.');
      return;
    }
    const text = await file.text();
    change(setBody)(text.replace(/^﻿/, ''));
    if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
    (e.target as HTMLInputElement).value = '';
  }

  async function duplicate() {
    const r = await post<{ id: number }>(`/admin/texts/${id}/duplicate`);
    navigate(`/admin/texts/${r.id}`);
  }

  async function remove() {
    const s = loaded?.stats;
    const ok = confirm(
      `Delete "${title}"?\n\nThe ${s?.pins ?? 0} words and ${s?.comments ?? 0} comments students saved on it will be deleted too, and you can't get them back.\n\nIf you only want to hide it, set it to Draft instead.`,
    );
    if (!ok) return;
    await del(`/admin/texts/${id}`);
    navigate('/admin');
  }

  if (!classes || (!isNew && !loaded)) {
    return <main class="page">{error ? <ErrorBox message={error} /> : <Loading />}</main>;
  }

  const visibleClasses = classes.filter((c) => !c.archived || classIds.includes(c.id));

  return (
    <main class="page page-wide">
      <p class="crumbs">
        <a href="/admin">Classes and texts</a>
      </p>
      <div class="section-head">
        <h1>{isNew ? 'New text' : 'Edit text'}</h1>
        {!isNew && (
          <div class="btn-group">
            <a class="btn" href={`/read/${id}`}>
              See it as a student
            </a>
            <a class="btn" href={`/admin/reports?text=${id}`}>
              See report
            </a>
            <button class="btn" type="button" onClick={duplicate}>
              Make a copy
            </button>
            <button class="btn btn-danger" type="button" onClick={remove}>
              Delete
            </button>
          </div>
        )}
      </div>
      {loaded && (
        <p class="muted small">
          Saved {formatDateTime(loaded.text.updated_at)}.{' '}
          {loaded.stats.readers === 0
            ? 'Nobody has opened it yet.'
            : `${loaded.stats.readers} student${loaded.stats.readers === 1 ? ' has' : 's have'} opened it, with ${loaded.stats.pins} words saved and ${loaded.stats.comments} comments.`}
        </p>
      )}
      {msg && (
        <p class="notice" role="status">
          {msg}
        </p>
      )}
      {error && <ErrorBox message={error} />}

      <form class="form editor" onSubmit={save}>
        <label class="field">
          <span class="label">Title</span>
          <input value={title} maxLength={200} required onInput={(e) => change(setTitle)((e.target as HTMLInputElement).value)} />
        </label>
        <label class="field">
          <span class="label">A note for students, shown above the text (you can leave this empty)</span>
          <textarea rows={2} value={notes} maxLength={5000} onInput={(e) => change(setNotes)((e.target as HTMLTextAreaElement).value)} lang="ja" />
        </label>
        <div class="field">
          <div class="editor-body-head">
            <label class="label" for="body">
              Text
            </label>
            <label class="btn btn-small upload">
              Open a file
              <input type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" onChange={upload} />
            </label>
          </div>
          <textarea
            id="body"
            class="editor-body"
            rows={18}
            value={body}
            required
            onInput={(e) => change(setBody)((e.target as HTMLTextAreaElement).value)}
            spellcheck
            lang="en"
          />
          <div class="editor-help">
            <span>
              Leave a blank line between paragraphs. You can write <code># Heading</code>, <code>**bold**</code> and <code>*italic*</code>.
            </span>
            <span class={tooLong ? 'over' : ''}>
              {plainLength.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()} characters
            </span>
          </div>
          <section class="editor-profile" aria-label="Word levels">
            <h2>Word levels</h2>
            <TeacherProfile profile={profile} loading={profiling} />
          </section>
          {!isNew && dirty && loaded && loaded.stats.pins + loaded.stats.comments > 0 && (
            <p class="field-hint">
              Students have already saved words or written comments here. They will follow your changes when you save.
            </p>
          )}
        </div>
        <fieldset class="field fieldset">
          <legend class="label">Classes</legend>
          {visibleClasses.length === 0 && (
            <p class="muted">
              No classes yet. <a href="/admin">Create a class</a> first.
            </p>
          )}
          <div class="check-list">
            {visibleClasses.map((c) => (
              <label class="check" key={c.id}>
                <input
                  type="checkbox"
                  checked={classIds.includes(c.id)}
                  onChange={(e) =>
                    change(setClassIds)((e.target as HTMLInputElement).checked ? [...classIds, c.id] : classIds.filter((x) => x !== c.id))
                  }
                />
                {c.name}
                {c.archived ? <span class="tag">Archived</span> : null}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset class="field fieldset">
          <legend class="label">Status</legend>
          <div class="check-list">
            <label class="check">
              <input type="radio" name="status" checked={!published} onChange={() => change(setPublished)(false)} />
              Draft. Only you can see it.
            </label>
            <label class="check">
              <input type="radio" name="status" checked={published} onChange={() => change(setPublished)(true)} />
              Published. Students in the ticked classes can read it.
            </label>
          </div>
        </fieldset>
        <div class="btn-group">
          <button class="btn btn-primary" type="submit" disabled={busy || tooLong || !title.trim() || !body.trim()}>
            {isNew ? 'Create text' : 'Save changes'}
          </button>
          {dirty && <span class="muted">Not saved yet</span>}
        </div>
      </form>
    </main>
  );
}
