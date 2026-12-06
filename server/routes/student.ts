import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv, SessionUser } from '../env';
import { bad, forbidden, idParam, int, notFound, readJson, str } from '../util';
import { parseText } from '../../shared/textformat';
import { makeAnchor } from '../../shared/anchor';
import { deleteTextsStatements, reanchorStatements, textBody, textTitle } from '../texts';
import { REPLY_COLUMNS, withReplies, type ReplyRow } from '../replies';

export const studentRoutes = new Hono<AppEnv>();

export const COMMENT_TAGS = ['', 'unclear', 'question', 'memo'] as const;
export const MAX_COMMENT_SPAN = 500;
export const MAX_COMMENT_BODY = 2000;
/** Most "My readings" one person can keep (keeps the free database tier safe). */
export const MAX_READINGS = 300;

interface TextRow {
  id: number;
  title: string;
  notes_ja: string;
  body: string;
  version: number;
  published: number;
  updated_at: number;
  /** Set when this is someone's own reading: whose it is. */
  owner_id: number | null;
  /** What the stored word-level profile was counted from (null = none yet). */
  profile_text_version: number | null;
  profile_dict_version: string | null;
}

const TEXT_SELECT = `SELECT t.id, t.title, t.notes_ja, t.body, t.version, t.published, t.updated_at, o.user_id AS owner_id,
                            pr.text_version AS profile_text_version, pr.dict_version AS profile_dict_version
                       FROM texts t
                       LEFT JOIN text_owners o ON o.text_id = t.id
                       LEFT JOIN text_profiles pr ON pr.text_id = t.id`;

/**
 * Load a text if this user may read it. Students: their own readings, and
 * published texts in one of their classes. The instructor can open any text
 * (needed to look at a student's own reading from the instructor area).
 */
export async function readableText(c: Context<AppEnv>, user: SessionUser, textId: number): Promise<TextRow> {
  const db = c.env.DB;
  const row =
    user.role === 'instructor'
      ? await db.prepare(`${TEXT_SELECT} WHERE t.id = ?`).bind(textId).first<TextRow>()
      : await db
          .prepare(
            `${TEXT_SELECT}
              WHERE t.id = ?1
                AND (o.user_id = ?2
                     OR (o.user_id IS NULL AND t.published = 1
                         AND EXISTS (SELECT 1 FROM text_classes tc
                                       JOIN class_members cm ON cm.class_id = tc.class_id
                                      WHERE tc.text_id = t.id AND cm.user_id = ?2)))`,
          )
          .bind(textId, user.id)
          .first<TextRow>();
  if (!row) throw notFound('Text not found');
  return row;
}

export const PIN_COLUMNS =
  'id, text_id, lemma, surface, start, "end", quote, prefix, suffix, text_version, meaning, level, sentence, detached, created_at';
export const COMMENT_COLUMNS =
  'id, text_id, start, "end", quote, prefix, suffix, text_version, body, tag, detached, created_at, updated_at';

// ---------- texts ----------

/**
 * The Home list: published texts from the user's classes, plus their own
 * readings (`personal = 1`). In student mode the instructor sees what a
 * student sees: published class texts (of one class with ?class=ID, else of
 * every class), never drafts, plus the instructor's own readings.
 */
studentRoutes.get('/texts', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const classId = user.role === 'instructor' ? int(c.req.query('class') || undefined, 'class', { min: 1, optional: true }) : 0;
  const classTexts =
    user.role === 'student'
      ? `SELECT tc.text_id FROM text_classes tc JOIN class_members cm ON cm.class_id = tc.class_id WHERE cm.user_id = ?1`
      : classId
        ? 'SELECT text_id FROM text_classes WHERE class_id = ?2'
        : 'SELECT text_id FROM text_classes';
  const cols = `t.id, t.title, t.notes_ja, t.created_at, t.updated_at, t.published,
                rs.first_opened_at, rs.last_opened_at,
                (SELECT pr.within_b1 FROM text_profiles pr WHERE pr.text_id = t.id AND pr.text_version = t.version) AS within_b1,
                (SELECT pr.above_b1 FROM text_profiles pr WHERE pr.text_id = t.id AND pr.text_version = t.version) AS above_b1,
                (SELECT COUNT(*) FROM pins p WHERE p.user_id = ?1 AND p.text_id = t.id) AS pin_count,
                (SELECT COUNT(*) FROM comments m WHERE m.user_id = ?1 AND m.text_id = t.id) AS comment_count`;
  // Two indexed halves instead of one OR, so neither scans the whole table.
  const stmt = db.prepare(
    `SELECT ${cols}, 1 AS personal
       FROM texts t LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
      WHERE t.id IN (SELECT text_id FROM text_owners WHERE user_id = ?1)
     UNION ALL
     SELECT ${cols}, 0 AS personal
       FROM texts t LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
      WHERE t.published = 1 AND t.id IN (${classTexts})
     ORDER BY created_at DESC
     LIMIT 1000`,
  );
  const { results } = await (classId ? stmt.bind(user.id, classId) : stmt.bind(user.id)).all();
  return c.json({ texts: results });
});

// ---------- word-level profile (counted in the browser) ----------

const PROFILE_KEYS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'none'] as const;

/**
 * Store a text's word-level profile. Only the instructor (any text) or the
 * owner of a personal reading may store it, and only for the current version.
 */
studentRoutes.put('/texts/:id/profile', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const text = await readableText(c, user, id);
  if (user.role !== 'instructor' && text.owner_id !== user.id) throw forbidden();
  const body = await readJson(c);
  const version = int(body.text_version, 'text_version', { min: 1 });
  if (version !== text.version) return c.json({ ok: false, stale: true }, 409);
  const dict = str(body.dict_version, 'dict_version', { max: 40, min: 1 });
  const tokens = int(body.tokens, 'tokens', { min: 0, max: 200_000 });
  const above = int(body.above_b1, 'above_b1', { min: 0, max: 200_000 });
  const within = Number(body.within_b1);
  if (!Number.isFinite(within) || within < 0 || within > 1) throw bad('within_b1 must be between 0 and 1');
  const raw = (body.counts ?? {}) as Record<string, unknown>;
  const counts: Record<string, number> = {};
  for (const k of PROFILE_KEYS) counts[k] = int(raw[k] ?? 0, `counts.${k}`, { min: 0, max: 200_000 });
  await c.env.DB.prepare(
    `INSERT INTO text_profiles (text_id, text_version, dict_version, tokens, within_b1, above_b1, counts, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
     ON CONFLICT (text_id) DO UPDATE SET text_version = ?2, dict_version = ?3, tokens = ?4, within_b1 = ?5, above_b1 = ?6,
                                          counts = ?7, updated_at = ?8`,
  )
    .bind(id, version, dict, tokens, within, above, JSON.stringify(counts), Date.now())
    .run();
  return c.json({ ok: true });
});

// ---------- my readings (texts a user adds for themselves) ----------

async function ownReading(db: D1Database, userId: number, id: number) {
  const row = await db
    .prepare(
      `SELECT t.id, t.title, t.body, t.version, t.created_at, t.updated_at
         FROM texts t JOIN text_owners o ON o.text_id = t.id
        WHERE t.id = ? AND o.user_id = ?`,
    )
    .bind(id, userId)
    .first<{ id: number; title: string; body: string; version: number; created_at: number; updated_at: number }>();
  if (!row) throw notFound('Text not found');
  return row;
}

studentRoutes.post('/my-texts', async (c) => {
  const user = c.get('user');
  const body = await readJson(c);
  const title = textTitle(body.title);
  const text = textBody(body.body);
  const db = c.env.DB;
  const have = await db.prepare('SELECT COUNT(*) AS n FROM text_owners WHERE user_id = ?').bind(user.id).first<{ n: number }>();
  if ((have?.n ?? 0) >= MAX_READINGS) {
    throw bad(
      `文章は${MAX_READINGS}件まで保存できます。古い文章を削除してください。 / You can keep up to ${MAX_READINGS} readings. Please delete an old one first.`,
      'too_many',
    );
  }
  const now = Date.now();
  // One batch = one transaction, so the text and its owner row are created together.
  const [inserted] = await db.batch([
    db
      .prepare(`INSERT INTO texts (title, notes_ja, body, version, published, created_at, updated_at) VALUES (?, '', ?, 1, 1, ?, ?) RETURNING id`)
      .bind(title, text, now, now),
    db.prepare('INSERT INTO text_owners (text_id, user_id) VALUES (last_insert_rowid(), ?)').bind(user.id),
  ]);
  return c.json({ id: (inserted.results[0] as { id: number }).id }, 201);
});

studentRoutes.get('/my-texts/:id', async (c) => {
  const text = await ownReading(c.env.DB, c.get('user').id, idParam(c));
  return c.json({ text });
});

studentRoutes.put('/my-texts/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const body = await readJson(c);
  const title = textTitle(body.title);
  const text = textBody(body.body);
  const db = c.env.DB;
  const current = await ownReading(db, user.id, id);
  const oldPlain = parseText(current.body).plain;
  const newPlain = parseText(text).plain;
  const changed = oldPlain !== newPlain;
  const version = changed ? current.version + 1 : current.version;
  const stmts = [db.prepare('UPDATE texts SET title = ?, body = ?, version = ?, updated_at = ? WHERE id = ?').bind(title, text, version, Date.now(), id)];
  if (changed) stmts.push(...(await reanchorStatements(db, id, oldPlain, newPlain, version)).stmts);
  await db.batch(stmts);
  return c.json({ ok: true, version, changed });
});

studentRoutes.delete('/my-texts/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const db = c.env.DB;
  await ownReading(db, user.id, id);
  await db.batch([...deleteTextsStatements(db, '?', id), db.prepare('DELETE FROM text_owners WHERE text_id = ?').bind(id)]);
  return c.json({ ok: true });
});

studentRoutes.get('/texts/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const text = await readableText(c, user, id);
  const db = c.env.DB;
  const now = Date.now();
  const mine = 'SELECT id FROM comments WHERE user_id = ?1 AND text_id = ?2';
  const [pins, comments, replies, , state] = await db.batch([
    db.prepare(`SELECT ${PIN_COLUMNS} FROM pins WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(user.id, id),
    db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(user.id, id),
    // replies as they were before this visit (seen_at null = new), then mark them seen
    db.prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (${mine})`).bind(user.id, id),
    db.prepare(`UPDATE comment_replies SET seen_at = ?3 WHERE seen_at IS NULL AND comment_id IN (${mine})`).bind(user.id, id, now),
    db
      .prepare(
        `INSERT INTO reading_state (user_id, text_id, first_opened_at, last_opened_at, scroll_pos)
         VALUES (?1, ?2, ?3, ?3, 0)
         ON CONFLICT (user_id, text_id) DO UPDATE SET last_opened_at = ?3
         RETURNING first_opened_at, last_opened_at, scroll_pos`,
      )
      .bind(user.id, id, now),
  ]);
  return c.json({
    text,
    pins: pins.results,
    comments: withReplies(comments.results as { id: number }[], replies.results as ReplyRow[]),
    state: state.results[0] ?? null,
  });
});

studentRoutes.put('/texts/:id/state', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const body = await readJson(c);
  const pos = int(body.scroll_pos, 'scroll_pos', { min: 0, max: 1_000_000 });
  await c.env.DB.prepare('UPDATE reading_state SET scroll_pos = ?, last_opened_at = ? WHERE user_id = ? AND text_id = ?')
    .bind(pos, Date.now(), user.id, id)
    .run();
  return c.json({ ok: true });
});

// ---------- pins ----------

studentRoutes.post('/texts/:id/pins', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const text = await readableText(c, user, id);
  const body = await readJson(c);
  const { plain } = parseText(text.body);
  const start = int(body.start, 'start', { min: 0, max: plain.length });
  const end = int(body.end, 'end', { min: start + 1, max: plain.length });
  if (end - start > 200) throw bad('Pinned span is too long');
  const lemma = str(body.lemma, 'lemma', { max: 100, min: 1 }).trim().toLowerCase();
  const meaning = str(body.meaning, 'meaning', { max: 300, optional: true });
  const level = str(body.level, 'level', { max: 4, optional: true });
  const sentence = str(body.sentence, 'sentence', { max: 600, optional: true });
  const a = makeAnchor(plain, start, end);
  const db = c.env.DB;

  const existing = await db
    .prepare(`SELECT ${PIN_COLUMNS} FROM pins WHERE user_id = ? AND text_id = ? AND start = ? AND "end" = ? AND detached = 0`)
    .bind(user.id, id, start, end)
    .first();
  if (existing) return c.json({ pin: existing });

  const now = Date.now();
  const [inserted] = await db.batch([
    db
      .prepare(
        `INSERT INTO pins (user_id, text_id, lemma, surface, start, "end", quote, prefix, suffix, text_version,
                           meaning, level, sentence, detached, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
         RETURNING ${PIN_COLUMNS}`,
      )
      .bind(user.id, id, lemma, a.quote, start, end, a.quote, a.prefix, a.suffix, text.version, meaning, level, sentence, now),
    // every saved word is a review card; saving it again brings a removed or "覚えた" card back
    db
      .prepare(
        `INSERT INTO review_cards (user_id, lemma, due, created_at) VALUES (?1, ?2, ?3, ?3)
         ON CONFLICT (user_id, lemma) DO UPDATE SET suspended = 0 WHERE suspended != 0`,
      )
      .bind(user.id, lemma, now),
  ]);
  return c.json({ pin: inserted.results[0] }, 201);
});

studentRoutes.delete('/pins/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const db = c.env.DB;
  const gone = await db.prepare('DELETE FROM pins WHERE id = ? AND user_id = ? RETURNING lemma').bind(id, user.id).first<{ lemma: string }>();
  if (!gone) throw notFound('Pin not found');
  // the word left the 単語帳 everywhere: its card leaves the review (its history is kept)
  await db
    .prepare(
      `UPDATE review_cards SET suspended = 2
        WHERE user_id = ?1 AND lemma = ?2 AND suspended = 0
          AND NOT EXISTS (SELECT 1 FROM pins WHERE user_id = ?1 AND lemma = ?2)`,
    )
    .bind(user.id, gone.lemma)
    .run();
  return c.json({ ok: true });
});

studentRoutes.get('/pins', async (c) => {
  const user = c.get('user');
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.text_id, p.lemma, p.surface, p.start, p."end", p.meaning, p.level, p.sentence, p.detached,
            p.created_at, t.title AS text_title
       FROM pins p JOIN texts t ON t.id = p.text_id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
      LIMIT 5000`,
  )
    .bind(user.id)
    .all();
  return c.json({ pins: results });
});

// ---------- comments ----------

function commentTag(v: unknown): string {
  const tag = v === undefined || v === null ? '' : String(v);
  if (!(COMMENT_TAGS as readonly string[]).includes(tag)) throw bad('Unknown tag');
  return tag;
}

studentRoutes.post('/texts/:id/comments', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const text = await readableText(c, user, id);
  const body = await readJson(c);
  const { plain } = parseText(text.body);
  const start = int(body.start, 'start', { min: 0, max: plain.length });
  const end = int(body.end, 'end', { min: start + 1, max: plain.length });
  if (end - start > MAX_COMMENT_SPAN) {
    throw bad('選択が長すぎます（500文字まで）。 / Selection is too long (max 500 characters).', 'too_long');
  }
  const note = str(body.body, 'body', { max: MAX_COMMENT_BODY, min: 1 }).trim();
  const tag = commentTag(body.tag);
  const a = makeAnchor(plain, start, end);
  const now = Date.now();
  const comment = await c.env.DB.prepare(
    `INSERT INTO comments (user_id, text_id, start, "end", quote, prefix, suffix, text_version, body, tag, detached,
                           created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
     RETURNING ${COMMENT_COLUMNS}`,
  )
    .bind(user.id, id, start, end, a.quote, a.prefix, a.suffix, text.version, note, tag, now, now)
    .first();
  return c.json({ comment }, 201);
});

studentRoutes.patch('/comments/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const body = await readJson(c);
  const note = str(body.body, 'body', { max: MAX_COMMENT_BODY, min: 1 }).trim();
  const tag = commentTag(body.tag);
  const comment = await c.env.DB.prepare(
    `UPDATE comments SET body = ?, tag = ?, updated_at = ? WHERE id = ? AND user_id = ? RETURNING ${COMMENT_COLUMNS}`,
  )
    .bind(note, tag, Date.now(), id, user.id)
    .first();
  if (!comment) throw notFound('Comment not found');
  return c.json({ comment });
});

studentRoutes.delete('/comments/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const db = c.env.DB;
  const [, res] = await db.batch([
    db.prepare('DELETE FROM comment_replies WHERE comment_id IN (SELECT id FROM comments WHERE id = ?1 AND user_id = ?2)').bind(id, user.id),
    db.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?').bind(id, user.id),
  ]);
  if (!res.meta.changes) throw notFound('Comment not found');
  return c.json({ ok: true });
});

/** My comments, each with the teacher's replies. Opening this page marks all replies as seen. */
studentRoutes.get('/comments', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const [comments, replies] = await db.batch([
    db
      .prepare(
        `SELECT m.id, m.text_id, m.start, m."end", m.quote, m.body, m.tag, m.detached, m.created_at, m.updated_at,
                t.title AS text_title
           FROM comments m JOIN texts t ON t.id = m.text_id
          WHERE m.user_id = ?
          ORDER BY m.created_at DESC
          LIMIT 2000`,
      )
      .bind(user.id),
    db.prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (SELECT id FROM comments WHERE user_id = ?)`).bind(user.id),
    db
      .prepare('UPDATE comment_replies SET seen_at = ?2 WHERE seen_at IS NULL AND comment_id IN (SELECT id FROM comments WHERE user_id = ?1)')
      .bind(user.id, Date.now()),
  ]);
  return c.json({ comments: withReplies(comments.results as { id: number }[], replies.results as ReplyRow[]) });
});

/** How many of the teacher's replies this user has not seen yet (for the menu badge). */
studentRoutes.get('/replies/unread', async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM comment_replies r
      WHERE r.seen_at IS NULL AND r.comment_id IN (SELECT id FROM comments WHERE user_id = ?)`,
  )
    .bind(c.get('user').id)
    .first<{ n: number }>();
  return c.json({ count: row?.n ?? 0 });
});

// ---------- settings ----------

studentRoutes.put('/me/settings', async (c) => {
  const user = c.get('user');
  const body = await readJson(c);
  const settings = body.settings;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw bad('settings must be an object');
  const json = JSON.stringify(settings);
  if (json.length > 2000) throw bad('settings too large');
  await c.env.DB.prepare(
    `INSERT INTO user_settings (user_id, settings_json) VALUES (?1, ?2)
     ON CONFLICT (user_id) DO UPDATE SET settings_json = ?2`,
  )
    .bind(user.id, json)
    .run();
  return c.json({ ok: true });
});

export function assertOwn(userId: number, row: { user_id: number } | null): void {
  if (!row) throw notFound();
  if (row.user_id !== userId) throw forbidden();
}
