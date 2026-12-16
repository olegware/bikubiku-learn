import { describe, expect, it } from 'vitest';
import { createEmptyCard, Rating, State } from 'ts-fsrs';
import { answer, dayNumber, limitsFrom, nextDayStart, preview, scheduler, streak, weekOf, type CardRow } from '../server/review';

const MIN = 60_000;
const DAY = 86_400_000;

function row(now: number, patch: Partial<CardRow> = {}): CardRow {
  const c = createEmptyCard(new Date(now));
  return {
    id: 1,
    user_id: 1,
    lemma: 'whale',
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: null,
    suspended: 0,
    created_at: now,
    ...patch,
  };
}

/** Apply an answer and return the stored row, as the API does. */
function after(r: CardRow, now: number, grade: Rating.Again | Rating.Hard | Rating.Good | Rating.Easy): CardRow {
  const { card } = answer(r, now, grade);
  return {
    ...r,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: now,
  };
}

describe('review days (Japan time, starting at 04:00)', () => {
  it('rolls over at 04:00 JST (19:00 UTC the day before)', () => {
    const before = Date.UTC(2026, 11, 6, 18, 59); // 2026-12-07 03:59 JST
    const at = Date.UTC(2026, 11, 6, 19, 0); // 2026-12-07 04:00 JST
    expect(dayNumber(at) - dayNumber(before)).toBe(1);
    expect(dayNumber(Date.UTC(2026, 11, 7, 14, 59))).toBe(dayNumber(at)); // 23:59 JST same day
  });
  it('knows when the next review day starts', () => {
    expect(nextDayStart(Date.UTC(2026, 11, 7, 3, 0))).toBe(Date.UTC(2026, 11, 7, 19, 0)); // 12:00 JST -> next 04:00 JST
    expect(nextDayStart(Date.UTC(2026, 11, 6, 18, 0))).toBe(Date.UTC(2026, 11, 6, 19, 0)); // 03:00 JST -> 04:00 JST
  });
  it('puts review days into the current week, Monday first', () => {
    const wed = Math.floor(Date.UTC(2026, 11, 16) / 86_400_000); // Wednesday 16 December 2026
    expect(weekOf([wed, wed - 2, wed - 3], wed)).toEqual({ done: [true, false, true, false, false, false, false], today: 2 });
    expect(weekOf([], wed - 3)).toEqual({ done: [false, false, false, false, false, false, false], today: 6 });
  });

  it('counts a streak of consecutive days ending today or yesterday', () => {
    expect(streak([10, 9, 8, 6], 10)).toBe(3);
    expect(streak([9, 8], 10)).toBe(2);
    expect(streak([8, 7], 10)).toBe(0);
    expect(streak([], 10)).toBe(0);
  });
});

describe('daily limits', () => {
  it('defaults to 10 new cards and 100 reviews a day', () => {
    expect(limitsFrom(null)).toEqual({ newPerDay: 10, reviewsPerDay: 100 });
    expect(limitsFrom('not json')).toEqual({ newPerDay: 10, reviewsPerDay: 100 });
  });
  it('uses the student settings when they are sensible', () => {
    expect(limitsFrom(JSON.stringify({ reviewNew: 20, reviewMax: 200 }))).toEqual({ newPerDay: 20, reviewsPerDay: 200 });
    expect(limitsFrom(JSON.stringify({ reviewNew: -1, reviewMax: 5 }))).toEqual({ newPerDay: 10, reviewsPerDay: 100 });
    expect(limitsFrom(JSON.stringify({ reviewNew: 0 }))).toEqual({ newPerDay: 0, reviewsPerDay: 100 });
  });
});

describe('FSRS scheduling (Anki defaults)', () => {
  const t0 = Date.UTC(2026, 11, 7, 3, 0);

  it('uses FSRS-6 with 90% desired retention', () => {
    expect(scheduler.parameters.request_retention).toBe(0.9);
    expect(scheduler.parameters.w).toHaveLength(21); // FSRS-6 has 21 parameters
  });

  it('offers longer waits for easier answers', () => {
    const p = preview(row(t0), t0);
    expect(p[Rating.Again]).toBeLessThanOrEqual(p[Rating.Hard]);
    expect(p[Rating.Hard]).toBeLessThanOrEqual(p[Rating.Good]);
    expect(p[Rating.Good]).toBeLessThan(p[Rating.Easy]);
    // learning steps: もう一度 brings a new card back after 1 minute
    expect(p[Rating.Again] - t0).toBe(1 * MIN);
  });

  it('a new card answered 正解 goes through the 1- and 10-minute steps, then waits days', () => {
    let r = after(row(t0), t0, Rating.Good);
    expect(r.state).toBe(State.Learning);
    expect(r.due - t0).toBe(10 * MIN);
    const t1 = t0 + 10 * MIN;
    r = after(r, t1, Rating.Good);
    expect(r.state).toBe(State.Review);
    expect(r.due - t1).toBeGreaterThanOrEqual(DAY);
  });

  it('簡単 on a new card skips the learning steps', () => {
    const r = after(row(t0), t0, Rating.Easy);
    expect(r.state).toBe(State.Review);
    expect(r.due - t0).toBeGreaterThanOrEqual(DAY);
  });

  it('forgetting a learned card (もう一度) counts a lapse and relearns it in 10 minutes', () => {
    let r = after(row(t0), t0, Rating.Easy);
    const later = r.due;
    r = after(r, later, Rating.Again);
    expect(r.state).toBe(State.Relearning);
    expect(r.lapses).toBe(1);
    expect(r.due - later).toBe(10 * MIN);
  });

  it('a card remembered on time waits longer each time', () => {
    let r = after(row(t0), t0, Rating.Easy);
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      const at = r.due;
      r = after(r, at, Rating.Good);
      gaps.push(r.due - at);
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });
});
