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
      <h3>Word review (復習)</h3>
      {r.cards === 0 ? (
        <p class="empty">{name} has no saved words to review yet.</p>
      ) : (
        <>
          <p class="prep-review-numbers">
            <span>
              <b>{r.answers}</b> answer{r.answers === 1 ? '' : 's'} on <b>{r.days}</b> day{r.days === 1 ? '' : 's'}
            </span>
            <span title="Share of answers on already-learned words that were not もう一度 (Anki's “true retention”)">
              remembered <b>{pct === null ? '—' : `${pct}%`}</b>
              {pct !== null && <span class="muted"> of learned words</span>}
            </span>
            <span>
              <b>{r.due}</b> due today
            </span>
            <span>
              <b>{r.cards}</b> words in review ({r.unseen} not started)
            </span>
          </p>
          {r.struggling.length > 0 && (
            <>
              <p class="muted small">Words {name} keeps forgetting (times forgotten after learning them):</p>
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
                      <td class="num">{w.lapses}×</td>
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
const TAG_NAME: Record<string, string> = { question: '質問 Question', unclear: 'わからない Don’t understand', memo: 'メモ Note', '': 'Comment' };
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
  const questions = data.comments.filter((c) => c.tag === 'question').length;
  const unclear = data.comments.filter((c) => c.tag === 'unclear').length;
  const waiting = data.comments.filter((c) => c.tag === 'question' && c.replies.length === 0).length;
  const sinceLabel =
    data.range === 'all'
      ? 'all time'
      : data.range === 'lesson' && data.last_lesson_at
        ? `the last lesson (${formatDateTime(data.last_lesson_at)})`
        : `${formatDate(data.since)} (${data.range === '30' ? 'last 30 days' : 'last 7 days'})`;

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
          <button type="button" class="btn btn-primary" onClick={lessonDone} title="The next summary starts from now">
            Lesson done — start a new period
          </button>
        </div>
      </div>
      {error && <ErrorBox message={error} />}
      {msg === 'done' && (
        <p class="notice">
          New period started. Everything {name} does from now on will show here before your next lesson.{' '}
          <button type="button" class="btn btn-small btn-quiet" onClick={undoLesson}>
            Undo
          </button>
        </p>
      )}

      <div class="prep-range">
        <div class="seg" role="radiogroup" aria-label="Period">
          {(
            [
              ['lesson', data.last_lesson_at ? 'Since last lesson' : 'Since last lesson (none yet: 7 days)'],
              ['7', 'Last 7 days'],
              ['30', 'Last 30 days'],
              ['all', 'All'],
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
        Since {sinceLabel}, {name} opened <b>{data.texts.length}</b> text{data.texts.length === 1 ? '' : 's'}, saved <b>{data.words.length}</b> word
        {data.words.length === 1 ? '' : 's'}
        {data.words.length > 0 && ` (${data.words.filter((w) => levelRank(w.level) <= 3).length} at B1 or above)`} and wrote{' '}
        <b>{data.comments.length}</b> comment{data.comments.length === 1 ? '' : 's'}
        {data.comments.length > 0 && ` (${questions} question${questions === 1 ? '' : 's'}, ${unclear} “don’t understand”)`}. Last signed in{' '}
        {formatDateTime(data.student.last_login_at)}.
        {waiting > 0 && (
          <>
            {' '}
            <span class="tag tag-warn">
              {waiting} question{waiting === 1 ? '' : 's'} waiting for a reply
            </span>
          </>
        )}
      </p>

      <div class="prep-grid">
        <div class="prep-col">
          <h3>Questions and comments ({comments.length})</h3>
          {comments.length === 0 && <p class="empty">No comments in this period.</p>}
          <ul class="question-list">
            {comments.map((c) => (
              <li key={c.id} class={`question prep-comment tag-${c.tag || 'none'}`}>
                <div class="question-head">
                  <span class={`tag-badge tag-${c.tag || 'none'}`}>{TAG_NAME[c.tag] ?? 'Comment'}</span>
                  <span class="muted small">
                    {c.text_title} · {formatDateTime(c.created_at)}
                  </span>
                  {c.detached ? <span class="tag">Detached</span> : null}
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
                <a class="btn btn-small btn-quiet" href={`/admin/view?user=${studentId}&text=${c.text_id}&c=${c.id}`}>
                  Show in the text
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div class="prep-col">
          <ReviewStats r={data.review} name={name} />
          <div class="section-head">
            <h3>Words saved ({words.length})</h3>
            {words.length > 0 && (
              <div class="btn-group">
                <button type="button" class="btn btn-small" onClick={copyWords} title="Word, meaning and level, one per line (pastes into a spreadsheet)">
                  {copied ? 'Copied' : 'Copy list'}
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
            <p class="empty">No words saved in this period.</p>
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

          <h3>Texts read ({data.texts.length})</h3>
          {data.texts.length === 0 ? (
            <p class="empty">No texts opened in this period.</p>
          ) : (
            <ul class="plain-list">
              {data.texts.map((t) => (
                <li key={t.id}>
                  <a href={`/admin/view?user=${studentId}&text=${t.id}`}>{t.title}</a> {t.personal ? <span class="tag">Own reading</span> : null}{' '}
                  <span class="muted small">
                    last opened {formatDateTime(t.last_opened_at)} · {t.new_pins} new word{t.new_pins === 1 ? '' : 's'} · {t.new_comments} new comment
                    {t.new_comments === 1 ? '' : 's'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3>Your notes for the next lesson</h3>
          <p class="muted small">Private: only you see these.</p>
          <textarea
            class="prep-notes"
            rows={5}
            value={notes}
            maxLength={10_000}
            placeholder="e.g. Review past tense; ask about the bottle story; bring the Unit 4 handout."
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
