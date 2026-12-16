import { useEffect, useState } from 'preact/hooks';
import { del, get, post, put } from '../api';
import { ErrorBox, Loading } from '../components/Status';
import { TeacherReplies } from '../components/Replies';
import { InContext } from '../components/InContext';
import { downloadCsv, formatDate, formatDateTime } from '../format';
import { Level } from '../reader/EntryView';
import type { Reply } from '../reader/types';

type Range = 'lesson' | '7' | '30' | 'all';

interface PrepComment {
  id: number;
  text_id: number;
  quote: string;
  body: string;
  tag: string;
  detached: number;
  created_at: number;
  updated_at: number;
  text_title: string;
  /** The whole sentence around the comment ('' when detached). */
  sentence: string;
  replies: Reply[];
}

interface PrepWord {
  id: number;
  text_id: number;
  lemma: string;
  meaning: string;
  level: string;
  sentence: string;
  detached: number;
  created_at: number;
  text_title: string;
}
interface PrepText {
  id: number;
  title: string;
  first_opened_at: number;
  last_opened_at: number;
  personal: number;
  new_pins: number;
  new_comments: number;
}
interface Prep {
  student: { id: number; username: string; display_name: string; last_login_at: number | null };
  range: Range;
  since: number;
  last_lesson_at: number | null;
  notes: { body: string; updated_at: number } | null;
  texts: PrepText[];
  words: PrepWord[];
  comments: PrepComment[];
  review: {
    answers: number;
    review_answers: number;
    remembered: number;
    days: number;
    due: number;
    cards: number;
    unseen: number;
    struggling: { lemma: string; lapses: number; reps: number; meaning: string | null; level: string | null }[];
  };
}

/** Word review (復習) numbers for the period, and the words most often forgotten. */
function ReviewStats({ r, name }: { r: Prep['review']; name: string }) {
  const pct = r.review_answers > 0 ? Math.round((100 * r.remembered) / r.review_answers) : null;
  return (
    <div class="prep-review">
      <h3>Flashcards</h3>
      {r.cards === 0 ? (
        <p class="empty">{name} has not saved any words yet.</p>
      ) : (
        <>
          <p>
            {r.answers === 0 ? (
              <>{name} has not done any reviews in this period. </>
            ) : (
              <>
                <b>{r.answers}</b> answer{r.answers === 1 ? '' : 's'} on <b>{r.days}</b> day{r.days === 1 ? '' : 's'}
                {pct !== null && (
                  <span title="Answers other than もう一度, on words learned before this period">
                    , and <b>{pct}%</b> of older words remembered
                  </span>
                )}
                .{' '}
              </>
            )}
            {r.due} of {r.cards} words {r.due === 1 ? 'is' : 'are'} due today{r.unseen > 0 && `, and ${r.unseen} ${r.unseen === 1 ? 'has' : 'have'} not come up yet`}.
          </p>
          {r.struggling.length > 0 && (
            <>
              <p>Words {name} keeps forgetting, and how many times:</p>
              <table class="table prep-words">
                <tbody>
                  {r.struggling.map((w) => (
                    <tr key={w.lemma}>
                      <td class="prep-word">
                        <b lang="en">{w.lemma}</b> <Level level={w.level ?? undefined} />
                      </td>
                      <td lang="ja" class="small">
                        {w.meaning}
                      </td>
                      <td class="num">{w.lapses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </div>
  );
}

const LEVEL_ORDER = ['C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
const levelRank = (l: string) => {
  const i = LEVEL_ORDER.indexOf(l.slice(0, 2).toUpperCase());
  return i < 0 ? LEVEL_ORDER.length : i;
};
const TAG_NAME: Record<string, string> = { question: 'Question', unclear: 'Didn’t understand', memo: 'Note', '': 'Comment' };
/** Questions first, then "don't understand", then the rest. */
const tagRank = (t: string) => (t === 'question' ? 0 : t === 'unclear' ? 1 : 2);

/**
 * "Before the lesson": what one student did since the last lesson (or in the
 * last 7/30 days), so a 1-on-1 lesson can start from their questions and new
 * words. "Lesson done" starts a new period.
 */
export function LessonPrep({ studentId }: { studentId: number }) {
  const [range, setRange] = useState<Range>('lesson');
  const [data, setData] = useState<Prep | null>(null);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState('');
  const [notesSaved, setNotesSaved] = useState<number | null>(null);
  const [notesDirty, setNotesDirty] = useState(false);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const load = (r: Range = range) =>
    get<Prep>(`/admin/students/${studentId}/prep?range=${r}`)
      .then((d) => {
        setData(d);
        setNotes(d.notes?.body ?? '');
        setNotesSaved(d.notes?.updated_at ?? null);
        setNotesDirty(false);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    setData(null);
    void load(range);
  }, [studentId, range]);

  async function lessonDone() {
    try {
      await post(`/admin/students/${studentId}/lesson-done`);
      setMsg('done');
      setRange('lesson');
      await load('lesson');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function undoLesson() {
    await del(`/admin/students/${studentId}/lesson-done`);
    setMsg('');
    await load('lesson');
  }
  async function saveNotes() {
    try {
      const r = await put<{ updated_at: number }>(`/admin/students/${studentId}/notes`, { body: notes });
      setNotesSaved(r.updated_at);
      setNotesDirty(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!data) return <section class="section prep">{error ? <ErrorBox message={error} /> : <Loading />}</section>;

  const name = data.student.display_name;
  const words = [...data.words].sort((a, b) => levelRank(a.level) - levelRank(b.level) || b.created_at - a.created_at);
  const levelCounts = LEVEL_ORDER.map((l) => [l, data.words.filter((w) => w.level.slice(0, 2).toUpperCase() === l).length] as const).filter(
    ([, n]) => n > 0,
  );
  const comments = [...data.comments].sort((a, b) => tagRank(a.tag) - tagRank(b.tag) || b.created_at - a.created_at);
  const waiting = data.comments.filter((c) => c.tag === 'question' && c.replies.length === 0).length;
  const sinceLabel =
    data.range === 'all'
      ? 'So far'
      : data.range === 'lesson' && data.last_lesson_at
        ? `Since the lesson on ${formatDate(data.last_lesson_at)}`
        : `In the last ${data.range === '30' ? '30' : '7'} days`;

  function copyWords() {
    const lines = words.map((w) => `${w.lemma}\t${w.meaning}${w.level ? `\t${w.level}` : ''}`);
    void navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  return (
    <section class="section prep">
      <div class="section-head">
        <h2>Before the lesson</h2>
        <div class="btn-group">
          <button type="button" class="btn btn-primary" onClick={lessonDone} title="Start counting again from now">
            Lesson done
          </button>
        </div>
      </div>
      {error && <ErrorBox message={error} />}
      {msg === 'done' && (
        <p class="notice">
          Starting fresh. What {name} does from now on will be here before your next lesson.{' '}
          <button type="button" class="link-btn" onClick={undoLesson}>
            Undo
          </button>
        </p>
      )}

      <div class="prep-range">
        <div class="seg" role="radiogroup" aria-label="Period">
          {(
            [
              ['lesson', 'Since the last lesson'],
              ['7', 'Last 7 days'],
              ['30', 'Last 30 days'],
              ['all', 'Everything'],
            ] as [Range, string][]
          ).map(([value, label]) => (
            <label key={value} class={`seg-opt${range === value ? ' selected' : ''}`}>
              <input type="radio" name="prep-range" checked={range === value} onChange={() => setRange(value)} />
              {label}
            </label>
          ))}
        </div>
      </div>

      <p class="prep-summary">
        {sinceLabel}, {name} opened <b>{data.texts.length}</b> text{data.texts.length === 1 ? '' : 's'}, saved <b>{data.words.length}</b> word
        {data.words.length === 1 ? '' : 's'} and wrote <b>{data.comments.length}</b> comment{data.comments.length === 1 ? '' : 's'}.
        {waiting > 0 && (
          <b class="needs-reply">
            {' '}
            {waiting === 1 ? 'One question still needs a reply.' : `${waiting} questions still need a reply.`}
          </b>
        )}
      </p>

      <div class="prep-grid">
        <div class="prep-col">
          <h3>Questions and comments</h3>
          {comments.length === 0 && <p class="empty">No comments yet.</p>}
          <ul class="question-list">
            {comments.map((c) => (
              <li key={c.id} class={`question prep-comment tag-${c.tag || 'none'}`}>
                <div class="question-head">
                  <span class={`tag-badge tag-${c.tag || 'none'}`}>{TAG_NAME[c.tag] ?? 'Comment'}</span>
                  <span class="muted small">
                    <a href={`/admin/view?user=${studentId}&text=${c.text_id}&c=${c.id}`} title="See it in the text">
                      {c.text_title}
                    </a>
                    , {formatDate(c.created_at)}
                  </span>
                  {c.detached ? <span class="tag">Lost its place</span> : null}
                </div>
                <blockquote lang="en">
                  <InContext sentence={c.sentence} quote={c.quote} />
                </blockquote>
                <p class="question-body" lang="ja">
                  {c.body}
                </p>
                <TeacherReplies
                  commentId={c.id}
                  replies={c.replies}
                  onChange={(replies) => setData((d) => d && { ...d, comments: d.comments.map((x) => (x.id === c.id ? { ...x, replies } : x)) })}
                />
              </li>
            ))}
          </ul>
        </div>

        <div class="prep-col">
          <ReviewStats r={data.review} name={name} />
          <div class="section-head">
            <h3>Words saved</h3>
            {words.length > 0 && (
              <div class="btn-group">
                <button type="button" class="btn btn-small" onClick={copyWords} title="You can paste this into a spreadsheet">
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  class="btn btn-small"
                  onClick={() =>
                    downloadCsv(`${name} - words.csv`, [
                      ['Word', 'Level', 'Meaning', 'Sentence', 'Text', 'Saved'],
                      ...words.map((w) => [w.lemma, w.level, w.meaning, w.sentence, w.text_title, formatDate(w.created_at)]),
                    ])
                  }
                >
                  CSV
                </button>
              </div>
            )}
          </div>
          {levelCounts.length > 0 && (
            <p class="level-counts">
              {levelCounts.map(([l, n]) => (
                <span key={l} class="level-count">
                  <Level level={l} /> {n}
                </span>
              ))}
            </p>
          )}
          {words.length === 0 ? (
            <p class="empty">No words yet.</p>
          ) : (
            <table class="table prep-words">
              <tbody>
                {words.map((w) => (
                  <tr key={w.id}>
                    <td class="prep-word">
                      <b lang="en">{w.lemma}</b> <Level level={w.level} />
                      <div class="muted small" lang="ja">
                        {w.meaning}
                      </div>
                    </td>
                    <td class="prep-sentence" lang="en">
                      {w.sentence}
                      <div class="muted small">{w.text_title}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <h3>Texts opened</h3>
          {data.texts.length === 0 ? (
            <p class="empty">None yet.</p>
          ) : (
            <ul class="plain-list">
              {data.texts.map((t) => (
                <li key={t.id}>
                  <a href={`/admin/view?user=${studentId}&text=${t.id}`}>{t.title}</a> {t.personal ? <span class="tag">Added by student</span> : null}{' '}
                  <span class="muted small">
                    {formatDate(t.last_opened_at)}, {t.new_pins} word{t.new_pins === 1 ? '' : 's'}, {t.new_comments} comment{t.new_comments === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3>Your notes for the next lesson</h3>
          <p class="muted">Only you can see these.</p>
          <textarea
            class="prep-notes"
            rows={5}
            value={notes}
            maxLength={10_000}
            placeholder="Go over past tense again. Bring the Unit 4 handout."
            aria-label="Your notes for the next lesson"
            onInput={(e) => {
              setNotes((e.target as HTMLTextAreaElement).value);
              setNotesDirty(true);
            }}
            onBlur={() => notesDirty && void saveNotes()}
          />
          <div class="btn-group">
            <button type="button" class="btn btn-small" disabled={!notesDirty} onClick={saveNotes}>
              Save notes
            </button>
            <span class="muted small">{notesDirty ? 'Not saved yet' : notesSaved ? `Saved ${formatDateTime(notesSaved)}` : ''}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
