import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { downloadCsv, formatDateTime } from '../format';
import { navigate } from '../router';
import { TeacherReplies } from '../components/Replies';
import type { Reply } from '../reader/types';

interface Overview {
  classes: { id: number; name: string; archived: number }[];
  texts: { id: number; title: string; class_ids: number[] }[];
}
interface Question {
  id: number;
  user_id: number;
  text_id: number;
  quote: string;
  body: string;
  detached: number;
  created_at: number;
  display_name: string;
  username: string;
  text_title: string;
  replies: Reply[];
}
interface HardSentence {
  sentence: string;
  students: number;
  saved_by: number;
  comments: { id: number; user_id: number; display_name: string; body: string; tag: string }[];
}
interface WordRow {
  lemma: string;
  students: number;
  level: string;
  meaning: string;
}
interface Unopened {
  id: number;
  username: string;
  display_name: string;
  last_login_at: number | null;
}

export function Reports({ query }: { query: URLSearchParams }) {
  const [ov, setOv] = useState<Overview | null>(null);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [error, setError] = useState('');
  const [textId, setTextId] = useState(Number(query.get('text')) || 0);
  const [classId, setClassId] = useState(Number(query.get('class')) || 0);
  const [words, setWords] = useState<WordRow[] | null>(null);
  const [unopened, setUnopened] = useState<Unopened[] | null>(null);
  const [hard, setHard] = useState<HardSentence[] | null>(null);
  const [allQuestions, setAllQuestions] = useState(false);
  const [answeredNow, setAnsweredNow] = useState<Set<number>>(new Set());

  useEffect(() => {
    get<Overview>('/admin/overview')
      .then((o) => {
        setOv(o);
        const t = o.texts.find((x) => x.id === textId) ?? o.texts[0];
        if (t) {
          setTextId(t.id);
          if (!classId || !t.class_ids.includes(classId)) setClassId(t.class_ids[0] ?? o.classes[0]?.id ?? 0);
        }
      })
      .catch((e) => setError(e.message));
    get<{ questions: Question[] }>('/admin/reports/questions')
      .then((r) => setQuestions(r.questions))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!textId || !classId) return;
    setWords(null);
    setUnopened(null);
    setHard(null);
    const q = `text_id=${textId}&class_id=${classId}`;
    get<{ words: WordRow[] }>(`/admin/reports/pins?${q}`)
      .then((r) => setWords(r.words))
      .catch((e) => setError(e.message));
    get<{ sentences: HardSentence[] }>(`/admin/reports/sentences?${q}`)
      .then((r) => setHard(r.sentences))
      .catch((e) => setError(e.message));
    get<{ students: Unopened[] }>(`/admin/reports/unopened?${q}`)
      .then((r) => setUnopened(r.students))
      .catch((e) => setError(e.message));
    history.replaceState(null, '', `/admin/reports?text=${textId}&class=${classId}${location.hash}`);
  }, [textId, classId]);

  useEffect(() => {
    if (location.hash === '#questions') document.getElementById('questions')?.scrollIntoView();
  }, [questions]);

  if (!ov) return <main class="page">{error ? <ErrorBox message={error} /> : <Loading />}</main>;
  const text = ov.texts.find((t) => t.id === textId);
  const cls = ov.classes.find((c) => c.id === classId);
  const unanswered = questions?.filter((q) => q.replies.length === 0) ?? [];
  // a question answered just now stays on screen until the page is reloaded
  const shownQuestions = allQuestions ? (questions ?? []) : (questions?.filter((q) => q.replies.length === 0 || answeredNow.has(q.id)) ?? []);

  return (
    <main class="page page-wide">
      <h1 class="page-title">Reports</h1>
      {error && <ErrorBox message={error} />}

      <section class="section">
        <div class="filters">
          <label class="filter">
            Text
            <select value={textId} onChange={(e) => setTextId(Number((e.target as HTMLSelectElement).value))}>
              {ov.texts.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label class="filter">
            Class
            <select value={classId} onChange={(e) => setClassId(Number((e.target as HTMLSelectElement).value))}>
              {ov.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {text && !text.class_ids.includes(c.id) ? ' (not assigned)' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        {ov.texts.length === 0 && <p class="empty">No texts yet.</p>}

        {text && cls && (
          <div class="admin-grid">
            <div>
              <div class="section-head">
                <h2>Most-pinned words</h2>
                <button
                  class="btn btn-small"
                  type="button"
                  disabled={!words?.length}
                  onClick={() =>
                    downloadCsv(`${text.title} - ${cls.name} - pinned words.csv`, [
                      ['Word', 'Students', 'CEFR level', 'Meaning'],
                      ...(words ?? []).map((w) => [w.lemma, w.students, w.level, w.meaning]),
                    ])
                  }
                >
                  Export CSV
                </button>
              </div>
              {!words && <Loading />}
              {words && words.length === 0 && <p class="empty">No pins yet from this class.</p>}
              {words && words.length > 0 && (
                <table class="table">
                  <thead>
                    <tr>
                      <th>Word</th>
                      <th class="num">Students</th>
                      <th>Level</th>
                      <th>Meaning</th>
                    </tr>
                  </thead>
                  <tbody>
                    {words.map((w) => (
                      <tr key={w.lemma}>
                        <td>{w.lemma}</td>
                        <td class="num">{w.students}</td>
                        <td>{w.level || '—'}</td>
                        <td lang="ja">{w.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div>
              <h2>Haven’t opened this text</h2>
              {!unopened && <Loading />}
              {unopened && unopened.length === 0 && <p class="empty">Everyone in {cls.name} has opened it.</p>}
              {unopened && unopened.length > 0 && (
                <table class="table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Username</th>
                      <th>Last login</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unopened.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <a href={`/admin/students/${s.id}`}>{s.display_name}</a>
                        </td>
                        <td class="mono">{s.username}</td>
                        <td class="muted">{formatDateTime(s.last_login_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {text && cls && (
          <div class="hard-sentences">
            <h2>Sentences students found hard</h2>
            <p class="muted small">
              Sentences in this text that students in {cls.name} marked わからない or 質問, most students first — a quick list of what to go over in class.
            </p>
            {!hard && <Loading />}
            {hard && hard.length === 0 && <p class="empty">No sentences marked yet.</p>}
            {hard && hard.length > 0 && (
              <ol class="sentence-list">
                {hard.map((s) => (
                  <li key={s.sentence} class="sentence-item">
                    <blockquote lang="en">{s.sentence}</blockquote>
                    <p class="muted small">
                      {s.students} student{s.students === 1 ? '' : 's'} marked it
                      {s.saved_by > 0 && ` · ${s.saved_by} student${s.saved_by === 1 ? '' : 's'} saved a word in it`}
                    </p>
                    <ul class="sentence-notes">
                      {s.comments.map((m) => (
                        <li key={m.id}>
                          <span class={`tag-badge tag-${m.tag}`} lang="ja">
                            {m.tag === 'question' ? '質問' : 'わからない'}
                          </span>{' '}
                          <a href={`/admin/view?user=${m.user_id}&text=${textId}&c=${m.id}`}>{m.display_name}</a>: <span lang="ja">{m.body}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>

      <section class="section" id="questions">
        <div class="section-head">
          <h2>Questions inbox (質問)</h2>
          {questions && questions.length > 0 && (
            <div class="seg" role="radiogroup" aria-label="Which questions">
              <label class={`seg-opt${!allQuestions ? ' selected' : ''}`}>
                <input type="radio" name="qfilter" checked={!allQuestions} onChange={() => setAllQuestions(false)} />
                Waiting for a reply ({unanswered.length})
              </label>
              <label class={`seg-opt${allQuestions ? ' selected' : ''}`}>
                <input type="radio" name="qfilter" checked={allQuestions} onChange={() => setAllQuestions(true)} />
                All ({questions.length})
              </label>
            </div>
          )}
        </div>
        {!questions && <Loading />}
        {questions && questions.length === 0 && <p class="empty">No questions yet. Students tag a comment 質問 to ask you something.</p>}
        {questions && questions.length > 0 && shownQuestions.length === 0 && <p class="empty">Every question has a reply.</p>}
        {shownQuestions.length > 0 && (
          <ul class="question-list">
            {shownQuestions.map((q) => (
              <li key={q.id} class="question">
                <div class="question-head">
                  <a href={`/admin/students/${q.user_id}`}>
                    <b>{q.display_name}</b>
                  </a>
                  <span class="muted small">
                    {q.text_title} · {formatDateTime(q.created_at)}
                  </span>
                  {q.detached ? <span class="tag">Detached</span> : null}
                  {q.replies.length > 0 && <span class="tag tag-ok">Replied</span>}
                </div>
                <blockquote lang="en">{q.quote}</blockquote>
                <p class="question-body" lang="ja">
                  {q.body}
                </p>
                <TeacherReplies
                  commentId={q.id}
                  replies={q.replies}
                  onChange={(replies) => {
                    setAnsweredNow((s) => new Set(s).add(q.id));
                    setQuestions((qs) => qs?.map((x) => (x.id === q.id ? { ...x, replies } : x)) ?? qs);
                  }}
                />
                <button class="btn btn-small btn-quiet" type="button" onClick={() => navigate(`/admin/view?user=${q.user_id}&text=${q.text_id}&c=${q.id}`)}>
                  Show in the text
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
