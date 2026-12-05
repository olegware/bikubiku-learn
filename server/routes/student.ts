import { Hono } from 'hono';
import type { Context } from 'hono';
import type { AppEnv, SessionUser } from '../env';
import { bad, forbidden, idParam, int, notFound, readJson, str } from '../util';
import { parseText } from '../../shared/textformat';
import { makeAnchor } from '../../shared/anchor';

export const studentRoutes = new Hono<AppEnv>();

export const COMMENT_TAGS = ['', 'unclear', 'question', 'memo'] as const;
export const MAX_COMMENT_SPAN = 500;
export const MAX_COMMENT_BODY = 2000;

interface TextRow {
  id: number;
  title: string;
  notes_ja: string;
  body: string;
  version: number;
  published: number;
  updated_at: number;
}

/** Load a text if this user may read it (students: published + in one of their classes). */
export async function readableText(c: Context<AppEnv>, user: SessionUser, textId: number): Promise<TextRow> {
  const db = c.env.DB;
  const row =
    user.role === 'instructor'
      ? await db
          .prepare('SELECT id, title, notes_ja, body, version, published, updated_at FROM texts WHERE id = ?')
          .bind(textId)
          .first<TextRow>()
      : await db
          .prepare(
            `SELECT t.id, t.title, t.notes_ja, t.body, t.version, t.published, t.updated_at
               FROM texts t
              WHERE t.id = ?1 AND t.published = 1
                AND EXISTS (SELECT 1 FROM text_classes tc
                              JOIN class_members cm ON cm.class_id = tc.class_id
                             WHERE tc.text_id = t.id AND cm.user_id = ?2)`,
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

studentRoutes.get('/texts', async (c) => {
  const user = c.get('user');
  const db = c.env.DB;
  const filter =
    user.role === 'instructor'
      ? '1 = 1'
      : `t.published = 1 AND t.id IN (SELECT tc.text_id FROM text_classes tc
                                      JOIN class_members cm ON cm.class_id = tc.class_id
                                     WHERE cm.user_id = ?1)`;
  const { results } = await db
    .prepare(
      `SELECT t.id, t.title, t.notes_ja, t.created_at, t.updated_at, t.published,
              rs.first_opened_at, rs.last_opened_at,
              (SELECT COUNT(*) FROM pins p WHERE p.user_id = ?1 AND p.text_id = t.id) AS pin_count,
              (SELECT COUNT(*) FROM comments m WHERE m.user_id = ?1 AND m.text_id = t.id) AS comment_count
         FROM texts t
         LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
        WHERE ${filter}
        ORDER BY t.created_at DESC
        LIMIT 500`,
    )
    .bind(user.id)
    .all();
  return c.json({ texts: results });
});

studentRoutes.get('/texts/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const text = await readableText(c, user, id);
  const db = c.env.DB;
  const now = Date.now();
  const [pins, comments, state] = await db.batch([
    db.prepare(`SELECT ${PIN_COLUMNS} FROM pins WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(user.id, id),
    db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(user.id, id),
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
    comments: comments.results,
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

  const pin = await db
    .prepare(
      `INSERT INTO pins (user_id, text_id, lemma, surface, start, "end", quote, prefix, suffix, text_version,
                         meaning, level, sentence, detached, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
       RETURNING ${PIN_COLUMNS}`,
    )
    .bind(user.id, id, lemma, a.quote, start, end, a.quote, a.prefix, a.suffix, text.version, meaning, level, sentence, Date.now())
    .first();
  return c.json({ pin }, 201);
});

studentRoutes.delete('/pins/:id', async (c) => {
  const user = c.get('user');
  const id = idParam(c);
  const res = await c.env.DB.prepare('DELETE FROM pins WHERE id = ? AND user_id = ?').bind(id, user.id).run();
  if (!res.meta.changes) throw notFound('Pin not found');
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
  const res = await c.env.DB.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?').bind(id, user.id).run();
  if (!res.meta.changes) throw notFound('Comment not found');
  return c.json({ ok: true });
});

studentRoutes.get('/comments', async (c) => {
  const user = c.get('user');
  const { results } = await c.env.DB.prepare(
    `SELECT m.id, m.text_id, m.start, m."end", m.quote, m.body, m.tag, m.detached, m.created_at, m.updated_at,
            t.title AS text_title
       FROM comments m JOIN texts t ON t.id = m.text_id
      WHERE m.user_id = ?
      ORDER BY m.created_at DESC
      LIMIT 2000`,
  )
    .bind(user.id)
    .all();
  return c.json({ comments: results });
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
