import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { DEFAULT_SHARED_PASSWORD } from '../env';
import { bad, bool, idParam, int, intArray, notFound, readJson, str } from '../util';
import { generateUniqueUsernames } from '../usernames';
import { instructorUsername } from '../auth';
import { MAX_TEXT_CHARS, parseText } from '../../shared/textformat';
import { reanchorAll, type StoredAnnotation } from '../../shared/anchor';
import { COMMENT_COLUMNS, PIN_COLUMNS } from './student';

export const adminRoutes = new Hono<AppEnv>();

const MAX_BULK = 200;

// ---------- overview ----------

adminRoutes.get('/overview', async (c) => {
  const db = c.env.DB;
  const [classes, texts, questions] = await db.batch([
    db.prepare(
      `SELECT c.id, c.name, c.archived, c.created_at,
              (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id) AS student_count
         FROM classes c ORDER BY c.archived, c.created_at DESC`,
    ),
    db.prepare(
      `SELECT t.id, t.title, t.published, t.version, t.created_at, t.updated_at, length(t.body) AS chars,
              (SELECT json_group_array(tc.class_id) FROM text_classes tc WHERE tc.text_id = t.id) AS class_ids
         FROM texts t ORDER BY t.created_at DESC LIMIT 500`,
    ),
    db.prepare("SELECT COUNT(*) AS n FROM comments WHERE tag = 'question'"),
  ]);
  return c.json({
    classes: classes.results,
    texts: (texts.results as Record<string, unknown>[]).map((t) => ({ ...t, class_ids: JSON.parse(String(t.class_ids)) })),
    question_count: (questions.results[0] as { n: number }).n,
  });
});

// ---------- classes ----------

adminRoutes.post('/classes', async (c) => {
  const body = await readJson(c);
  const name = str(body.name, 'name', { max: 100, min: 1 }).trim();
  const row = await c.env.DB.prepare('INSERT INTO classes (name, archived, created_at) VALUES (?, 0, ?) RETURNING *')
    .bind(name, Date.now())
    .first();
  return c.json({ class: row }, 201);
});

adminRoutes.get('/classes/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const [cls, roster, texts] = await db.batch([
    db.prepare('SELECT * FROM classes WHERE id = ?').bind(id),
    db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.disabled, u.last_login_at, u.created_at,
                (SELECT COUNT(*) FROM reading_state r WHERE r.user_id = u.id) AS texts_opened,
                (SELECT COUNT(*) FROM pins p WHERE p.user_id = u.id) AS pin_count,
                (SELECT COUNT(*) FROM comments m WHERE m.user_id = u.id) AS comment_count,
                (SELECT json_group_array(cm2.class_id) FROM class_members cm2 WHERE cm2.user_id = u.id) AS class_ids
           FROM class_members cm JOIN users u ON u.id = cm.user_id
          WHERE cm.class_id = ?
          ORDER BY u.display_name COLLATE NOCASE, u.username`,
      )
      .bind(id),
    db
      .prepare(
        `SELECT t.id, t.title, t.published FROM text_classes tc JOIN texts t ON t.id = tc.text_id
          WHERE tc.class_id = ? ORDER BY t.created_at DESC`,
      )
      .bind(id),
  ]);
  if (!cls.results[0]) throw notFound('Class not found');
  return c.json({
    class: cls.results[0],
    students: (roster.results as Record<string, unknown>[]).map((s) => ({ ...s, class_ids: JSON.parse(String(s.class_ids)) })),
    texts: texts.results,
  });
});

adminRoutes.patch('/classes/:id', async (c) => {
  const id = idParam(c);
  const body = await readJson(c);
  const db = c.env.DB;
  const current = await db.prepare('SELECT * FROM classes WHERE id = ?').bind(id).first<{ name: string; archived: number }>();
  if (!current) throw notFound('Class not found');
  const name = body.name === undefined ? current.name : str(body.name, 'name', { max: 100, min: 1 }).trim();
  const archived = body.archived === undefined ? current.archived : bool(body.archived) ? 1 : 0;
  const row = await db.prepare('UPDATE classes SET name = ?, archived = ? WHERE id = ? RETURNING *').bind(name, archived, id).first();
  return c.json({ class: row });
});

adminRoutes.delete('/classes/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM class_members WHERE class_id = ?').bind(id),
    db.prepare('DELETE FROM text_classes WHERE class_id = ?').bind(id),
    db.prepare('DELETE FROM classes WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

/** Add students: { names: ["Aiko", ...] } or { count: 35 } for "Student 01…" slots. */
adminRoutes.post('/classes/:id/students', async (c) => {
  const classId = idParam(c);
  const body = await readJson(c);
  const db = c.env.DB;
  const cls = await db.prepare('SELECT id FROM classes WHERE id = ?').bind(classId).first();
  if (!cls) throw notFound('Class not found');

  let names: string[];
  if (body.count !== undefined && body.count !== null && body.count !== '') {
    const count = int(body.count, 'count', { min: 1, max: MAX_BULK });
    const { results } = await db
      .prepare(
        `SELECT u.display_name FROM class_members cm JOIN users u ON u.id = cm.user_id
          WHERE cm.class_id = ? AND u.display_name LIKE 'Student %'`,
      )
      .bind(classId)
      .all<{ display_name: string }>();
    let next = 1;
    for (const r of results) {
      const m = /^Student (\d+)$/.exec(r.display_name);
      if (m) next = Math.max(next, Number(m[1]) + 1);
    }
    const width = Math.max(2, String(next + count - 1).length);
    names = Array.from({ length: count }, (_, i) => `Student ${String(next + i).padStart(width, '0')}`);
  } else {
    if (!Array.isArray(body.names)) throw bad('names or count is required');
    names = body.names
      .map((n) => (typeof n === 'string' ? n.normalize('NFC').trim() : ''))
      .filter((n) => n.length > 0);
    if (names.length === 0) throw bad('Type at least one name');
    if (names.length > MAX_BULK) throw bad(`At most ${MAX_BULK} students at once`);
    if (names.some((n) => n.length > 100)) throw bad('Names must be 100 characters or less');
  }

  const reserved = [instructorUsername(c.env) ?? ''];
  const usernames = await generateUniqueUsernames(
    names.length,
    async (candidates) => {
      const { results } = await db
        .prepare('SELECT username FROM users WHERE username IN (SELECT value FROM json_each(?))')
        .bind(JSON.stringify(candidates))
        .all<{ username: string }>();
      return results.map((r) => r.username);
    },
    reserved,
  );
  const rows = names.map((n, i) => ({ u: usernames[i], n }));
  const now = Date.now();
  await db.batch([
    db
      .prepare(
        `INSERT INTO users (username, display_name, role, disabled, created_at)
         SELECT json_extract(value, '$.u'), json_extract(value, '$.n'), 'student', 0, ?2 FROM json_each(?1)`,
      )
      .bind(JSON.stringify(rows), now),
    db
      .prepare(
        `INSERT OR IGNORE INTO class_members (class_id, user_id)
         SELECT ?1, id FROM users WHERE username IN (SELECT value FROM json_each(?2))`,
      )
      .bind(classId, JSON.stringify(usernames)),
  ]);
  const { results } = await db
    .prepare(
      `SELECT id, username, display_name FROM users WHERE username IN (SELECT value FROM json_each(?)) ORDER BY id`,
    )
    .bind(JSON.stringify(usernames))
    .all();
  return c.json({ students: results }, 201);
});

adminRoutes.get('/classes/:id/slips', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const cls = await db.prepare('SELECT id, name FROM classes WHERE id = ?').bind(id).first();
  if (!cls) throw notFound('Class not found');
  const { results } = await db
    .prepare(
      `SELECT u.id, u.username, u.display_name FROM class_members cm JOIN users u ON u.id = cm.user_id
        WHERE cm.class_id = ? AND u.disabled = 0 ORDER BY u.display_name COLLATE NOCASE, u.username`,
    )
    .bind(id)
    .all();
  return c.json({ class: cls, students: results, shared_password: c.env.SHARED_PASSWORD || DEFAULT_SHARED_PASSWORD });
});

// ---------- students ----------

adminRoutes.get('/students/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const [user, classes, texts] = await db.batch([
    db
      .prepare("SELECT id, username, display_name, disabled, created_at, last_login_at FROM users WHERE id = ? AND role = 'student'")
      .bind(id),
    db
      .prepare('SELECT c.id, c.name, c.archived FROM class_members cm JOIN classes c ON c.id = cm.class_id WHERE cm.user_id = ?')
      .bind(id),
    db
      .prepare(
        `SELECT t.id, t.title, t.published, rs.first_opened_at, rs.last_opened_at,
                (SELECT COUNT(*) FROM pins p WHERE p.user_id = ?1 AND p.text_id = t.id) AS pin_count,
                (SELECT COUNT(*) FROM comments m WHERE m.user_id = ?1 AND m.text_id = t.id) AS comment_count
           FROM texts t
           LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
          WHERE t.id IN (SELECT tc.text_id FROM text_classes tc JOIN class_members cm ON cm.class_id = tc.class_id
                          WHERE cm.user_id = ?1)
             OR rs.user_id IS NOT NULL
          ORDER BY t.created_at DESC`,
      )
      .bind(id),
  ]);
  if (!user.results[0]) throw notFound('Student not found');
  return c.json({ student: user.results[0], classes: classes.results, texts: texts.results });
});

adminRoutes.patch('/students/:id', async (c) => {
  const id = idParam(c);
  const body = await readJson(c);
  const db = c.env.DB;
  const current = await db
    .prepare("SELECT display_name, disabled FROM users WHERE id = ? AND role = 'student'")
    .bind(id)
    .first<{ display_name: string; disabled: number }>();
  if (!current) throw notFound('Student not found');
  const name = body.display_name === undefined ? current.display_name : str(body.display_name, 'display_name', { max: 100, min: 1 }).trim();
  const disabled = body.disabled === undefined ? current.disabled : bool(body.disabled) ? 1 : 0;
  const stmts = [db.prepare('UPDATE users SET display_name = ?, disabled = ? WHERE id = ?').bind(name, disabled, id)];
  if (disabled) stmts.push(db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
  await db.batch(stmts);
  return c.json({ ok: true, display_name: name, disabled });
});

adminRoutes.post('/students/:id/new-username', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const exists = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id).first();
  if (!exists) throw notFound('Student not found');
  const [username] = await generateUniqueUsernames(
    1,
    async (candidates) => {
      const { results } = await db
        .prepare('SELECT username FROM users WHERE username IN (SELECT value FROM json_each(?))')
        .bind(JSON.stringify(candidates))
        .all<{ username: string }>();
      return results.map((r) => r.username);
    },
    [instructorUsername(c.env) ?? ''],
  );
  await db.batch([
    db.prepare('UPDATE users SET username = ? WHERE id = ?').bind(username, id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
  ]);
  return c.json({ username });
});

/** Add to a class, or move between classes when from_class_id is given. */
adminRoutes.post('/students/:id/classes', async (c) => {
  const id = idParam(c);
  const body = await readJson(c);
  const classId = int(body.class_id, 'class_id', { min: 1 });
  const from = body.from_class_id ? int(body.from_class_id, 'from_class_id', { min: 1 }) : 0;
  const db = c.env.DB;
  const [student, cls] = await db.batch([
    db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id),
    db.prepare('SELECT id FROM classes WHERE id = ?').bind(classId),
  ]);
  if (!student.results[0] || !cls.results[0]) throw notFound();
  const stmts = [db.prepare('INSERT OR IGNORE INTO class_members (class_id, user_id) VALUES (?, ?)').bind(classId, id)];
  if (from && from !== classId) {
    stmts.push(db.prepare('DELETE FROM class_members WHERE class_id = ? AND user_id = ?').bind(from, id));
  }
  await db.batch(stmts);
  return c.json({ ok: true });
});

adminRoutes.delete('/students/:id/classes/:classId', async (c) => {
  const id = idParam(c);
  const classId = idParam(c, 'classId');
  await c.env.DB.prepare('DELETE FROM class_members WHERE class_id = ? AND user_id = ?').bind(classId, id).run();
  return c.json({ ok: true });
});

adminRoutes.get('/students/:id/impact', async (c) => {
  const id = idParam(c);
  const row = await c.env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM pins WHERE user_id = ?1) AS pins,
            (SELECT COUNT(*) FROM comments WHERE user_id = ?1) AS comments,
            (SELECT COUNT(*) FROM reading_state WHERE user_id = ?1) AS texts_opened`,
  )
    .bind(id)
    .first();
  return c.json(row);
});

adminRoutes.delete('/students/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const exists = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id).first();
  if (!exists) throw notFound('Student not found');
  await db.batch([
    db.prepare('DELETE FROM pins WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM comments WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM reading_state WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM user_settings WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM class_members WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

// ---------- texts ----------

interface TextInput {
  title: string;
  notes_ja: string;
  body: string;
  class_ids: number[];
  published: number;
}

function textInput(body: Record<string, unknown>): TextInput {
  const text = str(body.body, 'body', { max: MAX_TEXT_CHARS * 2, min: 1 });
  if (parseText(text).plain.length > MAX_TEXT_CHARS) throw bad(`The text is too long (max ${MAX_TEXT_CHARS} characters).`);
  if (text.length > MAX_TEXT_CHARS + 10_000) throw bad(`The text is too long (max ${MAX_TEXT_CHARS} characters).`);
  return {
    title: str(body.title, 'title', { max: 200, min: 1 }).trim(),
    notes_ja: str(body.notes_ja, 'notes_ja', { max: 5000, optional: true }).trim(),
    body: text,
    class_ids: intArray(body.class_ids, 'class_ids'),
    published: bool(body.published) ? 1 : 0,
  };
}

function classLinks(db: D1Database, textId: number, classIds: number[]): D1PreparedStatement[] {
  return [
    db.prepare('DELETE FROM text_classes WHERE text_id = ?').bind(textId),
    db
      .prepare(
        `INSERT OR IGNORE INTO text_classes (text_id, class_id)
         SELECT ?1, c.id FROM classes c WHERE c.id IN (SELECT value FROM json_each(?2))`,
      )
      .bind(textId, JSON.stringify(classIds)),
  ];
}

adminRoutes.post('/texts', async (c) => {
  const input = textInput(await readJson(c));
  const db = c.env.DB;
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO texts (title, notes_ja, body, version, published, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?) RETURNING id`,
    )
    .bind(input.title, input.notes_ja, input.body, input.published, now, now)
    .first<{ id: number }>();
  await db.batch(classLinks(db, row!.id, input.class_ids));
  return c.json({ id: row!.id }, 201);
});

adminRoutes.get('/texts/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const [text, classes, stats] = await db.batch([
    db.prepare('SELECT * FROM texts WHERE id = ?').bind(id),
    db.prepare('SELECT class_id FROM text_classes WHERE text_id = ?').bind(id),
    db.prepare(
      `SELECT (SELECT COUNT(*) FROM pins WHERE text_id = ?1) AS pins,
              (SELECT COUNT(*) FROM comments WHERE text_id = ?1) AS comments,
              (SELECT COUNT(*) FROM reading_state WHERE text_id = ?1) AS readers`,
    ).bind(id),
  ]);
  if (!text.results[0]) throw notFound('Text not found');
  return c.json({
    text: text.results[0],
    class_ids: (classes.results as Record<string, unknown>[]).map((r) => r.class_id),
    stats: stats.results[0],
  });
});

adminRoutes.put('/texts/:id', async (c) => {
  const id = idParam(c);
  const input = textInput(await readJson(c));
  const db = c.env.DB;
  const current = await db.prepare('SELECT body, version FROM texts WHERE id = ?').bind(id).first<{ body: string; version: number }>();
  if (!current) throw notFound('Text not found');
  const now = Date.now();
  const oldPlain = parseText(current.body).plain;
  const newPlain = parseText(input.body).plain;
  const changed = oldPlain !== newPlain;
  const version = changed ? current.version + 1 : current.version;

  const stmts: D1PreparedStatement[] = [
    db
      .prepare('UPDATE texts SET title = ?, notes_ja = ?, body = ?, published = ?, version = ?, updated_at = ? WHERE id = ?')
      .bind(input.title, input.notes_ja, input.body, input.published, version, now, id),
    ...classLinks(db, id, input.class_ids),
  ];

  const summary = { kept: 0, moved: 0, detached: 0 };
  if (changed) {
    const [pins, comments] = await db.batch([
      db.prepare('SELECT id, start, "end", quote, prefix, suffix, detached FROM pins WHERE text_id = ?').bind(id),
      db.prepare('SELECT id, start, "end", quote, prefix, suffix, detached FROM comments WHERE text_id = ?').bind(id),
    ]);
    for (const [table, rows] of [
      ['pins', pins.results],
      ['comments', comments.results],
    ] as const) {
      const r = reanchorAll(rows as unknown as StoredAnnotation[], oldPlain, newPlain);
      summary.kept += r.kept;
      summary.moved += r.moved;
      summary.detached += r.detached;
      if (r.updates.length === 0) continue;
      const payload = r.updates.map((u) => ({ id: u.id, s: u.start, e: u.end, p: u.prefix, x: u.suffix, d: u.detached }));
      stmts.push(
        db
          .prepare(
            `UPDATE ${table} SET start = json_extract(j.value, '$.s'), "end" = json_extract(j.value, '$.e'),
                    prefix = json_extract(j.value, '$.p'), suffix = json_extract(j.value, '$.x'),
                    detached = json_extract(j.value, '$.d'), text_version = ?2
               FROM json_each(?1) AS j
              WHERE ${table}.id = json_extract(j.value, '$.id')`,
          )
          .bind(JSON.stringify(payload), version),
      );
    }
  }
  await db.batch(stmts);
  return c.json({ ok: true, version, changed, reanchor: summary });
});

adminRoutes.post('/texts/:id/duplicate', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO texts (title, notes_ja, body, version, published, created_at, updated_at)
       SELECT title || ' (copy)', notes_ja, body, 1, 0, ?2, ?2 FROM texts WHERE id = ?1 RETURNING id`,
    )
    .bind(id, now)
    .first<{ id: number }>();
  if (!row) throw notFound('Text not found');
  await db
    .prepare('INSERT INTO text_classes (text_id, class_id) SELECT ?, class_id FROM text_classes WHERE text_id = ?')
    .bind(row.id, id)
    .run();
  return c.json({ id: row.id }, 201);
});

adminRoutes.delete('/texts/:id', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM pins WHERE text_id = ?').bind(id),
    db.prepare('DELETE FROM comments WHERE text_id = ?').bind(id),
    db.prepare('DELETE FROM reading_state WHERE text_id = ?').bind(id),
    db.prepare('DELETE FROM text_classes WHERE text_id = ?').bind(id),
    db.prepare('DELETE FROM texts WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

// ---------- reports ----------

adminRoutes.get('/reports/pins', async (c) => {
  const textId = int(c.req.query('text_id'), 'text_id', { min: 1 });
  const classId = int(c.req.query('class_id'), 'class_id', { min: 1 });
  const { results } = await c.env.DB.prepare(
    `SELECT p.lemma, COUNT(DISTINCT p.user_id) AS students, MAX(p.level) AS level, MAX(p.meaning) AS meaning
       FROM pins p
      WHERE p.text_id = ?1 AND p.user_id IN (SELECT user_id FROM class_members WHERE class_id = ?2)
      GROUP BY p.lemma
      ORDER BY students DESC, p.lemma
      LIMIT 500`,
  )
    .bind(textId, classId)
    .all();
  return c.json({ words: results });
});

adminRoutes.get('/reports/questions', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT m.id, m.user_id, m.text_id, m.start, m."end", m.quote, m.body, m.detached, m.created_at,
            u.display_name, u.username, t.title AS text_title
       FROM comments m
       JOIN users u ON u.id = m.user_id
       JOIN texts t ON t.id = m.text_id
      WHERE m.tag = 'question' AND u.role = 'student'
      ORDER BY m.created_at DESC
      LIMIT 300`,
  ).all();
  return c.json({ questions: results });
});

adminRoutes.get('/reports/unopened', async (c) => {
  const textId = int(c.req.query('text_id'), 'text_id', { min: 1 });
  const classId = int(c.req.query('class_id'), 'class_id', { min: 1 });
  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.last_login_at
       FROM class_members cm JOIN users u ON u.id = cm.user_id
      WHERE cm.class_id = ?2 AND u.disabled = 0
        AND NOT EXISTS (SELECT 1 FROM reading_state r WHERE r.user_id = u.id AND r.text_id = ?1)
      ORDER BY u.display_name COLLATE NOCASE`,
  )
    .bind(textId, classId)
    .all();
  return c.json({ students: results });
});

/** Read-only view of one student's pins and comments on one text. */
adminRoutes.get('/view', async (c) => {
  const userId = int(c.req.query('user_id'), 'user_id', { min: 1 });
  const textId = int(c.req.query('text_id'), 'text_id', { min: 1 });
  const db = c.env.DB;
  const [student, text, pins, comments] = await db.batch([
    db.prepare('SELECT id, username, display_name FROM users WHERE id = ?').bind(userId),
    db.prepare('SELECT id, title, notes_ja, body, version, published, updated_at FROM texts WHERE id = ?').bind(textId),
    db.prepare(`SELECT ${PIN_COLUMNS} FROM pins WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(userId, textId),
    db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(userId, textId),
  ]);
  if (!student.results[0] || !text.results[0]) throw notFound();
  return c.json({
    student: student.results[0],
    text: text.results[0],
    pins: pins.results,
    comments: comments.results,
  });
});
