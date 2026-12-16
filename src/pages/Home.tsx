import { useEffect, useState } from 'preact/hooks';
import { get } from '../api';
import { J, jp, L } from '../components/Bi';
import { Icon } from '../components/Icon';
import { Pic, type PicName } from '../components/Pic';
import { RingCard } from '../components/RingCard';
import { Bubble, ErrorBox, Loading } from '../components/Status';
import { isTouch } from '../device';
import { formatDay } from '../format';
import { t, tip, type Key } from '../i18n';
import { tx, english } from '../lang';
import { useSession } from '../session';
import { getSettings, updateSettings } from '../settings';
import { useStudentMode } from '../studentMode';
import { useUnreadReplies } from '../unread';

interface TextItem {
  id: number;
  title: string;
  notes_ja: string;
  created_at: number;
  first_opened_at: number | null;
  last_opened_at: number | null;
  pin_count: number;
  comment_count: number;
  personal: number;
  /** word-level summary (null until the text has been counted) */
  within_b1: number | null;
  above_b1: number | null;
}

interface ReviewSummary {
  due: number;
  new: number;
  done_today: number;
  has_cards: boolean;
  reviewed?: boolean;
  /** Monday to Sunday: was anything reviewed that day? */
  week?: { done: boolean[]; today: number };
}

export function Home() {
  const { me } = useSession();
  const mode = useStudentMode();
  const [texts, setTexts] = useState<TextItem[] | null>(null);
  const [error, setError] = useState('');
  const [review, setReview] = useState<ReviewSummary | null>(null);
  const [startHidden, setStartHidden] = useState(getSettings().startHidden);
  // in student mode the instructor can look at one class's texts
  const query = me?.role === 'instructor' && mode.classId ? `?class=${mode.classId}` : '';

  useEffect(() => {
    setTexts(null);
    get<{ texts: TextItem[] }>(`/texts${query}`)
      .then((r) => setTexts(r.texts))
      .catch((e) => setError(e.message));
  }, [query]);

  useEffect(() => {
    get<ReviewSummary>('/review/summary')
      .then(setReview)
      .catch(() => setReview(null));
  }, []);

  const assigned = texts?.filter((t) => !t.personal) ?? [];
  const mine = texts?.filter((t) => t.personal) ?? [];
  const started = !!texts?.some((t) => t.first_opened_at);

  return (
    <main class="home">
      <Sky texts={texts} review={review} />
      {error && (
        <div class="page">
          <ErrorBox message={error} />
        </div>
      )}
      {!texts && !error && <Loading />}
      {texts && (
        <div class={`page home-grid${started ? '' : ' home-new'}`}>
          <NextText texts={texts} />

          <div class="home-side">
            {review && <ReviewPanel s={review} />}
            {!startHidden && review && (
              <FirstSteps
                texts={texts}
                reviewed={!!review.reviewed}
                onHide={() => {
                  setStartHidden(true);
                  updateSettings({ startHidden: true });
                }}
              />
            )}
          </div>

          <div class="home-lists">
            <section class="section">
              <h2>
                <L k="fromTeacher" inline />
              </h2>
              {assigned.length === 0 ? (
                <p class="empty">
                  <J k="noTexts" />
                </p>
              ) : (
                <TextList texts={assigned} />
              )}
            </section>

            <section class="section my-readings">
              <h2>
                <L k="myReadings" inline />
              </h2>
              {mine.length > 0 && <TextList texts={mine} editable />}
              <div class="add-own">
                {mine.length === 0 && <Pic name="scan" h={112} lazy />}
                <div>
                  {mine.length === 0 && (
                    <p>
                      <J k="myReadingsHelp" />
                    </p>
                  )}
                  <a class="btn" href="/readings/new">
                    <J k="addReading" />
                  </a>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}

/** The top of Home: the hamster says the one thing worth doing now. */
function Sky({ texts, review }: { texts: TextItem[] | null; review: ReviewSummary | null }) {
  const unread = useUnreadReplies('', false); // the menu keeps the count fresh
  const waiting = (review?.due ?? 0) + (review?.new ?? 0);
  let says: Key = 'hamIdle';
  let pic: PicName = 'hamster';
  if (unread > 0) [says, pic] = ['hamReply', 'hamster-happy'];
  else if (texts && !texts.some((t) => t.first_opened_at)) [says, pic] = ['hamNew', 'hamster-happy'];
  else if (waiting > 0) says = 'hamReview';
  else if (review && review.done_today > 0) [says, pic] = ['hamDone', 'hamster-sleep'];
  return (
    <div class="sky">
      <div class="sky-in">
        <Pic name={pic} h={150} class="sky-ham" />
        {texts && (
          <Bubble k={says}>
            {says === 'hamReply' && (
              <a class="bubble-link" href="/comments">
                <J k="seeReply" />
              </a>
            )}
          </Bubble>
        )}
        <Pic name="rabbit" h={138} class="sky-mate" />
        <Pic name="bear" h={124} class="sky-mate" />
      </div>
    </div>
  );
}

/** The text to read next: the one opened most recently, or the first unread one. */
function NextText({ texts }: { texts: TextItem[] }) {
  const opened = texts.filter((t) => t.last_opened_at).sort((a, b) => (b.last_opened_at ?? 0) - (a.last_opened_at ?? 0));
  const assigned = texts.filter((t) => !t.personal);
  const text = opened[0] ?? assigned.find((x) => !x.first_opened_at) ?? assigned[0] ?? texts[0];
  if (!text) return null;
  const resume = !!opened[0];
  return (
    <section class="now">
      <h2>
        <L k={resume ? 'nowReading' : 'firstText'} inline />
      </h2>
      <p class="now-title" lang="en">
        {text.title}
      </p>
      {text.notes_ja && (
        <p class="now-note" lang="ja">
          {jp(text.notes_ja.split('\n')[0])}
        </p>
      )}
      <a class="btn btn-primary btn-large" href={`/read/${text.id}`}>
        <J k={resume ? 'continueReading' : 'startReading'} />
      </a>
    </section>
  );
}

const days = () => (english() ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : ['月', '火', '水', '木', '金', '土', '日']);

/** Today's review as a ring flashcard, and a sunflower seed for every day reviewed this week. */
function ReviewPanel({ s }: { s: ReviewSummary }) {
  const waiting = s.due + s.new;
  return (
    <RingCard class={`review-panel${s.has_cards ? '' : ' review-panel-empty'}`}>
      <h2>
        <L k="todayReview" inline />
      </h2>
      {!s.has_cards ? (
        <p>
          <J k="reviewNoCards" />
        </p>
      ) : waiting === 0 ? (
        <p>
          <J k="reviewDoneShort" />
        </p>
      ) : (
        <>
          <p class="review-big">
            <b>{waiting}</b>
            <span>{t('wordsUnit')}</span>
          </p>
          <p class="review-panel-counts">
            {s.due > 0 && <span>{tx(`前に見た単語 ${s.due}語`, `${s.due} seen before`)}</span>}
            {s.new > 0 && <span>{tx(`新しい単語 ${s.new}語`, `${s.new} new`)}</span>}
          </p>
          <a class="btn btn-primary" href="/review">
            <J k="startReview" />
          </a>
        </>
      )}
      {s.has_cards && s.week && <Week week={s.week} />}
    </RingCard>
  );
}

export function Week({ week }: { week: { done: boolean[]; today: number } }) {
  const n = week.done.filter(Boolean).length;
  return (
    <ol class="week" aria-label={tx(`今週は${n}日復習しました`, `You reviewed on ${n} day${n === 1 ? '' : 's'} this week`)}>
      {week.done.map((done, i) => (
        <li key={i} class={`${done ? 'done' : ''}${i === week.today ? ' today' : ''}`}>
          <span class="week-day">
            {days()[i]}
          </span>
          <span class="week-seed">{done && <Pic name="seed" h={17} />}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Four things to try in the first lesson, on a sticky note. Each one gets a
 * red-pen tick from what the student has really done.
 */
function FirstSteps({ texts, reviewed, onHide }: { texts: TextItem[]; reviewed: boolean; onHide: () => void }) {
  const touch = isTouch();
  const steps: { k: Key; hint?: Key; done: boolean }[] = [
    { k: 'step1', done: texts.some((t) => t.first_opened_at) },
    { k: 'step2', hint: touch ? 'step2HintTouch' : 'step2Hint', done: texts.some((t) => t.pin_count > 0) },
    { k: 'step3', hint: touch ? 'step3HintTouch' : 'step3Hint', done: texts.some((t) => t.comment_count > 0) },
    { k: 'step4', hint: 'step4Hint', done: reviewed },
  ];
  if (steps.every((s) => s.done)) return null;
  const next = steps.findIndex((s) => !s.done);
  return (
    <section class="memo first-steps">
      <h2>
        <L k="step0" inline />
      </h2>
      <button type="button" class="memo-close" onClick={onHide} aria-label={t('close')} title={tip('close')}>
        <Icon name="close" size={18} />
      </button>
      <ul>
        {steps.map((s, i) => (
          <li key={s.k} class={s.done ? 'done' : ''}>
            <span class="tickbox" aria-hidden="true">
              {s.done && <RedTick />}
            </span>
            <span>
              <L k={s.k} inline />
              {s.done && <span class="visually-hidden">{tx('（できました）', ' (done)')}</span>}
              {i === next && s.hint && (
                <span class="step-hint">
                  <J k={s.hint} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <a href="/help">
        <J k="seeHelp" />
      </a>
    </section>
  );
}

/** A tick as a teacher draws it: quick, and a little outside the box. */
function RedTick() {
  return (
    <svg viewBox="0 0 30 28" width="30" height="28">
      <path d="M4 14.5c2.2 2 4 4.4 5.6 7.6C13 14.6 18.4 8 26.5 3" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

function TextList({ texts, editable = false }: { texts: TextItem[]; editable?: boolean }) {
  return (
    <ul class="text-list">
      {texts.map((x) => (
        <li key={x.id} class="text-row">
          <a class="text-item" href={`/read/${x.id}`}>
            <span class="text-item-title" lang="en">
              {x.title}
              {!x.first_opened_at && (
                <span class="new-mark" title={tip('unread')}>
                  {t('unread')}
                </span>
              )}
            </span>
            {x.notes_ja && (
              <span class="text-item-notes" lang="ja">
                {x.notes_ja.split('\n')[0]}
              </span>
            )}
            <span class="text-item-meta">
              <span>{formatDay(x.created_at)}</span>
              {x.pin_count > 0 && <span>{tx(`単語 ${x.pin_count}`, `${x.pin_count} word${x.pin_count === 1 ? '' : 's'}`)}</span>}
              {x.comment_count > 0 && <span>{tx(`コメント ${x.comment_count}`, `${x.comment_count} comment${x.comment_count === 1 ? '' : 's'}`)}</span>}
              {!!x.above_b1 && <span title={tx('英検準1級くらいから上の単語', 'Words from about Eiken Grade Pre-1')}>{tx(`B2以上の単語 ${x.above_b1}`, `${x.above_b1} ${x.above_b1 === 1 ? 'word' : 'words'} at B2 or above`)}</span>}
            </span>
          </a>
          {editable && (
            <a class="text-edit" href={`/readings/${x.id}`} aria-label={tx(`${x.title} を編集`, `Edit ${x.title}`)} title={tip('edit')}>
              {tx('編集', 'Edit')}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
