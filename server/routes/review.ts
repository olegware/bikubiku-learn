// /api/review: the built-in review of saved words (FSRS, see ../review.ts).
import { Hono } from 'hono';
import type { Grade } from 'ts-fsrs';
import type { AppEnv } from '../env';
import { bool, idParam, int, notFound, readJson } from '../util';
import { answer, CARD_COLUMNS, dayNumber, limitsFrom, nextDayStart, preview, State, streak, weekOf, type CardRow } from '../review';

export const reviewRoutes = new Hono<AppEnv>();

interface DayRow {
  answers: number;
  reviews: number;
  new_cards: number;
}

/** Today's numbers and how many new cards / reviews are still allowed today. */
async function today(db: D1Database, userId: number, now: number) {
  const day = dayNumber(now);
  const [settings, counts] = await db.batch([
    db.prepare('SELECT settings_json FROM user_settings WHERE user_id = ?').bind(userId),
    db.prepare('SELECT answers, reviews, new_cards FROM review_days WHERE user_id = ? AND day = ?').bind(userId, day),
  ]);
  const limits = limitsFrom((settings.results[0] as { settings_json?: string } | undefined)?.settings_json);
  const done = (counts.results[0] as DayRow | undefined) ?? { answers: 0, reviews: 0, new_cards: 0 };
  return {
    day,
    limits,
    done,
    newLeft: Math.max(0, limits.newPerDay - done.new_cards),
    reviewsLeft: Math.max(0, limits.reviewsPerDay - done.reviews),
  };
}

/** For Home: how many cards are waiting today, today's answers, and the streak. */
reviewRoutes.get('/summary', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const now = Date.now();
  const t = await today(db, user.id, now);
  const [counts, days] = await db.batch([
    db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1 AND suspended = 0 AND state IN (1, 3) AND due <= ?2) AS learning,
           (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1 AND suspended = 0 AND state = 2 AND due < ?3) AS review,
           (SELECT COUNT(*) FROM (SELECT 1 FROM review_cards WHERE user_id = ?1 AND suspended = 0 AND state = 0 LIMIT ?4)) AS new_cards,
           EXISTS (SELECT 1 FROM review_cards WHERE user_id = ?1) AS has_cards`,
      )
      .bind(user.id, now, nextDayStart(now), t.newLeft),
    db.prepare('SELECT day FROM review_days WHERE user_id = ? ORDER BY day DESC LIMIT 120').bind(user.id),
  ]);
  const n = counts.results[0] as { learning: number; review: number; new_cards: number; has_cards: number };
  return c.json({
    due: n.learning + Math.min(n.review, t.reviewsLeft),
    new: n.new_cards,
    done_today: t.done.answers,
    streak: streak(
      (days.results as { day: number }[]).map((d) => d.day),
      t.day,
    ),
    /** Monday to Sunday: the days with a review (the seeds on Home). */
    week: weekOf(
      (days.results as { day: number }[]).map((d) => d.day),
      t.day,
    ),
    has_cards: !!n.has_cards,
    /** Has this student ever answered a card (for the "getting started" checklist). */
    reviewed: days.results.length > 0,
    limits: t.limits,
  });
});

interface PinInfo {
  lemma: string;
  meaning: string;
  level: string;
  sentence: string;
  quote: string;
  text_id: number;
  text_title: string;
}

/**
 * Today's cards: learning cards first, then reviews due today, then new
 * cards, within the student's daily limits. Each card comes with when it
 * would be due again for each answer, and the sentence it was saved from.
 */
reviewRoutes.get('/queue', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const now = Date.now();
  const cutoff = nextDayStart(now);
  const t = await today(db, user.id, now);
  const base = `SELECT ${CARD_COLUMNS} FROM review_cards WHERE user_id = ?1 AND suspended = 0`;
  const [learning, reviews, fresh] = await db.batch([
    db.prepare(`${base} AND state IN (1, 3) AND due < ?2 ORDER BY due LIMIT 200`).bind(user.id, cutoff),
    db.prepare(`${base} AND state = 2 AND due < ?2 ORDER BY due LIMIT ?3`).bind(user.id, cutoff, t.reviewsLeft),
    db.prepare(`${base} AND state = 0 ORDER BY due LIMIT ?2`).bind(user.id, t.newLeft),
  ]);
  const cards = [...learning.results, ...reviews.results, ...fresh.results] as CardRow[];
  if (cards.length === 0) return c.json({ cards: [], now, limits: t.limits, done_today: t.done.answers });

  // the sentence each word was saved from (the newest one that has a sentence)
  const lemmas = [...new Set(cards.map((x) => x.lemma))];
  const { results: pins } = await db
    .prepare(
      `SELECT p.lemma, p.meaning, p.level, p.sentence, p.quote, p.text_id, t.title AS text_title
         FROM pins p JOIN texts t ON t.id = p.text_id
        WHERE p.user_id = ? AND p.lemma IN (SELECT value FROM json_each(?))
        ORDER BY p.created_at DESC`,
    )
    .bind(user.id, JSON.stringify(lemmas))
    .all<PinInfo>();
  const info = new Map<string, PinInfo>();
  for (const p of pins) {
    const have = info.get(p.lemma);
    if (!have || (!have.sentence && p.sentence)) info.set(p.lemma, p);
  }

  // a card whose word is no longer saved anywhere (e.g. its text was deleted) leaves the review
  const orphans = cards.filter((x) => !info.has(x.lemma)).map((x) => x.id);
  if (orphans.length) {
    await db.prepare('UPDATE review_cards SET suspended = 2 WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(orphans)).run();
  }

  return c.json({
    now,
    limits: t.limits,
    done_today: t.done.answers,
    cards: cards
      .filter((x) => info.has(x.lemma))
      .map((x) => ({
        id: x.id,
        lemma: x.lemma,
        state: x.state,
        due: x.due,
        reps: x.reps,
        lapses: x.lapses,
        preview: preview(x, now),
        info: info.get(x.lemma),
      })),
  });
});

/** Record an answer (1 = もう一度, 2 = 難しい, 3 = 正解, 4 = 簡単) and schedule the card. */
reviewRoutes.post('/:id/answer', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const body = await readJson(c);
  const rating = int(body.rating, 'rating', { min: 1, max: 4 }) as Grade;
  const duration = Math.min(int(body.duration_ms ?? 0, 'duration_ms', { min: 0, max: 86_400_000 }), 600_000);
  const db = c.env.DB;
  const row = await db.prepare(`SELECT ${CARD_COLUMNS} FROM review_cards WHERE id = ? AND user_id = ? AND suspended = 0`).bind(id, user.id).first<CardRow>();
  if (!row) throw notFound('Card not found');

  const now = Date.now();
  const { card, log } = answer(row, now, rating);
  const next: CardRow = {
    ...row,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.getTime() : now,
  };
  await db.batch([
    db
      .prepare(
        `UPDATE review_cards SET due = ?, stability = ?, difficulty = ?, elapsed_days = ?, scheduled_days = ?, learning_steps = ?,
                reps = ?, lapses = ?, state = ?, last_review = ? WHERE id = ?`,
      )
      .bind(next.due, next.stability, next.difficulty, next.elapsed_days, next.scheduled_days, next.learning_steps, next.reps, next.lapses, next.state, next.last_review, id),
    db
      .prepare(
        `INSERT INTO review_logs (card_id, user_id, rating, state, due, stability, difficulty, elapsed_days, last_elapsed_days,
                                  scheduled_days, learning_steps, review_at, duration_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        user.id,
        log.rating,
        log.state,
        log.due.getTime(),
        log.stability,
        log.difficulty,
        log.elapsed_days,
        log.last_elapsed_days,
        log.scheduled_days,
        log.learning_steps,
        log.review.getTime(),
        duration,
      ),
    // daily counts: new cards seen and review cards answered count against the limits
    db
      .prepare(
        `INSERT INTO review_days (user_id, day, answers, reviews, new_cards) VALUES (?1, ?2, 1, ?3, ?4)
         ON CONFLICT (user_id, day) DO UPDATE SET answers = answers + 1, reviews = reviews + ?3, new_cards = new_cards + ?4`,
      )
      .bind(user.id, dayNumber(now), row.state === State.Review ? 1 : 0, row.state === State.New ? 1 : 0),
  ]);
  return c.json({
    card: { id, lemma: row.lemma, state: next.state, due: next.due, reps: next.reps, lapses: next.lapses, preview: preview(next, now) },
    now,
  });
});

/** "覚えた": take a card out of review (or put it back). */
reviewRoutes.post('/:id/suspend', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const on = bool((await readJson(c)).suspended);
  const res = await c.env.DB.prepare('UPDATE review_cards SET suspended = ? WHERE id = ? AND user_id = ? AND suspended IN (0, 1)')
    .bind(on ? 1 : 0, id, user.id)
    .run();
  if (!res.meta.changes) throw notFound('Card not found');
  return c.json({ ok: true });
});
