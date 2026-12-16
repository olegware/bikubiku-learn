// Built-in review: FSRS-6 scheduling (the algorithm Anki uses) via ts-fsrs.
// Settings follow Anki's defaults: 90% desired retention, learning steps of
// 1 and 10 minutes, a 10-minute relearning step, and a little "fuzz" on long
// intervals so cards saved together don't stay bunched up.
import { fsrs, generatorParameters, Rating, State, type Card, type Grade, type ReviewLog } from 'ts-fsrs';

export const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 36500,
    enable_fuzz: true,
    enable_short_term: true,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
  }),
);

export { Rating, State };

/** A review_cards row (times in ms since 1970). */
export interface CardRow {
  id: number;
  user_id: number;
  lemma: string;
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: number | null;
  suspended: number;
  created_at: number;
}

export const CARD_COLUMNS =
  'id, user_id, lemma, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review, suspended, created_at';

export function toCard(r: CardRow): Card {
  return {
    due: new Date(r.due),
    stability: r.stability,
    difficulty: r.difficulty,
    elapsed_days: r.elapsed_days,
    scheduled_days: r.scheduled_days,
    learning_steps: r.learning_steps,
    reps: r.reps,
    lapses: r.lapses,
    state: r.state as State,
    last_review: r.last_review ? new Date(r.last_review) : undefined,
  };
}

/** When the card would next be due for each answer (1 = もう一度 … 4 = 簡単), in ms. */
export function preview(r: CardRow, now: number): Record<Grade, number> {
  const p = scheduler.repeat(toCard(r), new Date(now));
  return {
    [Rating.Again]: p[Rating.Again].card.due.getTime(),
    [Rating.Hard]: p[Rating.Hard].card.due.getTime(),
    [Rating.Good]: p[Rating.Good].card.due.getTime(),
    [Rating.Easy]: p[Rating.Easy].card.due.getTime(),
  } as Record<Grade, number>;
}

export function answer(r: CardRow, now: number, grade: Grade): { card: Card; log: ReviewLog } {
  return scheduler.next(toCard(r), new Date(now), grade);
}

// ---------- review days (Japan time; a day starts at 04:00, like Anki) ----------

export const DAY_MS = 86_400_000;
/** Japan is UTC+9 all year; the review day rolls over at 04:00 local time. */
const DAY_OFFSET = (9 - 4) * 3_600_000;

export function dayNumber(ms: number): number {
  return Math.floor((ms + DAY_OFFSET) / DAY_MS);
}

/** Start of the next review day (04:00 Japan time), in ms. */
export function nextDayStart(ms: number): number {
  return (dayNumber(ms) + 1) * DAY_MS - DAY_OFFSET;
}

/** Days in a row (ending today or yesterday) with at least one answer. `days` sorted newest first. */
export function streak(days: number[], today: number): number {
  if (days.length === 0 || days[0] < today - 1) return 0;
  let n = 1;
  for (let i = 1; i < days.length && days[i] === days[i - 1] - 1; i++) n++;
  return n;
}

// ---------- daily limits (student settings) ----------

export const DEFAULT_NEW_PER_DAY = 10;
export const DEFAULT_REVIEWS_PER_DAY = 100;

export function limitsFrom(settingsJson: string | null | undefined): { newPerDay: number; reviewsPerDay: number } {
  let s: Record<string, unknown> = {};
  try {
    s = settingsJson ? JSON.parse(settingsJson) : {};
  } catch {
    /* use defaults */
  }
  const pick = (v: unknown, def: number, lo: number, hi: number) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= lo && n <= hi ? n : def;
  };
  return {
    newPerDay: pick(s.reviewNew, DEFAULT_NEW_PER_DAY, 0, 100),
    reviewsPerDay: pick(s.reviewMax, DEFAULT_REVIEWS_PER_DAY, 10, 1000),
  };
}

/**
 * The current week, Monday to Sunday, for the seeds on Home: which days had at
 * least one answer, and which of the seven is today. Day 0 (1970-01-01) was a Thursday.
 */
export function weekOf(days: number[], today: number): { done: boolean[]; today: number } {
  const index = (today + 3) % 7;
  const monday = today - index;
  return { done: Array.from({ length: 7 }, (_, i) => days.includes(monday + i)), today: index };
}
