import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { DEFAULT_SHARED_PASSWORD } from '../env';
import { bad, bool, idParam, int, intArray, notFound, readJson, str } from '../util';
import { generateUniqueUsernames } from '../usernames';
import { hashPassword, instructorUsername } from '../auth';
import { parseText } from '../../shared/textformat';
import { COMMENT_COLUMNS, PIN_COLUMNS } from './student';
import { deleteTextsStatements, NOT_PERSONAL, reanchorStatements, textBody, textTitle } from '../texts';
import { MAX_REPLY_BODY, REPLY_COLUMNS, withReplies, type ReplyRow } from '../replies';
import { sentenceAround } from '../../shared/anchor';
import { nextDayStart } from '../review';

/** Shift that makes a review day start at 04:00 Japan time (see server/review.ts). */
const DAY_OFFSET_SQL = (9 - 4) * 3_600_000;

export const adminRoutes = new Hono<AppEnv>();

const MAX_BULK = 200;
const MIN_PASSWORD = 6;

// ---------- overview ----------

adminRoutes.get('/overview', async (c) => {
  const db = c.env.DB;
  const [classes, texts, questions] = await db.batch([
    db.prepare(
      `SELECT c.id, c.name, c.archived, c.created_at,
              (SELECT COUNT(*) FROM class_members m WHERE m.class_id = c.id) AS student_count,
              -- for 1-on-1 classes the dashboard links straight to that student's lesson prep
              (SELECT u.id FROM class_members m JOIN users u ON u.id = m.user_id WHERE m.class_id = c.id LIMIT 1) AS first_student_id,
              (SELECT u.display_name FROM class_members m JOIN users u ON u.id = m.user_id WHERE m.class_id = c.id LIMIT 1) AS first_student_name
         FROM classes c ORDER BY c.archived, c.created_at DESC`,
    ),
    db.prepare(
      `SELECT t.id, t.title, t.published, t.version, t.created_at, t.updated_at, length(t.body) AS chars,
              (SELECT json_group_array(tc.class_id) FROM text_classes tc WHERE tc.text_id = t.id) AS class_ids,
              pr.within_b1, pr.above_b1, pr.tokens AS profile_tokens
         FROM texts t LEFT JOIN text_profiles pr ON pr.text_id = t.id AND pr.text_version = t.version
        WHERE ${NOT_PERSONAL} ORDER BY t.created_at DESC LIMIT 500`,
    ),
    // questions from students that have no reply yet
    db.prepare(
      `SELECT COUNT(*) AS n FROM comments m
        WHERE m.tag = 'question'
          AND m.user_id IN (SELECT id FROM users WHERE role = 'student')
          AND NOT EXISTS (SELECT 1 FROM comment_replies r WHERE r.comment_id = m.id)`,
    ),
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
                (u.password_hash IS NOT NULL) AS own_password,
                (SELECT COUNT(*) FROM reading_state r WHERE r.user_id = u.id) AS texts_opened,
                (SELECT COUNT(*) FROM text_owners o WHERE o.user_id = u.id) AS reading_count,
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
      `SELECT u.id, u.username, u.display_name, (u.password_hash IS NOT NULL) AS own_password
         FROM class_members cm JOIN users u ON u.id = cm.user_id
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
        `SELECT t.id, t.title, t.published, t.created_at, rs.first_opened_at, rs.last_opened_at,
                (SELECT COUNT(*) FROM pins p WHERE p.user_id = ?1 AND p.text_id = t.id) AS pin_count,
                (SELECT COUNT(*) FROM comments m WHERE m.user_id = ?1 AND m.text_id = t.id) AS comment_count,
                (o.user_id IS NOT NULL) AS personal
           FROM texts t
           LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
           LEFT JOIN text_owners o ON o.text_id = t.id
          WHERE t.id IN (SELECT tc.text_id FROM text_classes tc JOIN class_members cm ON cm.class_id = tc.class_id
                          WHERE cm.user_id = ?1)
             OR t.id IN (SELECT text_id FROM text_owners WHERE user_id = ?1)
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

/** Give a student their own password, or (password: null) go back to the shared one. It is never sent back. */
adminRoutes.put('/students/:id/password', async (c) => {
  const id = idParam(c);
  const body = await readJson(c);
  const db = c.env.DB;
  const exists = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id).first();
  if (!exists) throw notFound('Student not found');
  let hash: string | null = null;
  if (body.password !== null) {
    const password = str(body.password, 'password', { max: 100 });
    if (password !== password.trim()) throw bad('The password cannot start or end with a space');
    if (password.length < MIN_PASSWORD) throw bad(`The password needs at least ${MIN_PASSWORD} characters`);
    hash = await hashPassword(password);
  }
  await db.batch([
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(hash, id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
  ]);
  return c.json({ ok: true, own_password: hash ? 1 : 0 });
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
            (SELECT COUNT(*) FROM reading_state WHERE user_id = ?1) AS texts_opened,
            (SELECT COUNT(*) FROM text_owners WHERE user_id = ?1) AS readings`,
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
    // their own readings, and anything anyone attached to them
    ...deleteTextsStatements(db, 'SELECT text_id FROM text_owners WHERE user_id = ?', id),
    db.prepare('DELETE FROM text_owners WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM comment_replies WHERE comment_id IN (SELECT id FROM comments WHERE user_id = ?)').bind(id),
    db.prepare('DELETE FROM lesson_marks WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM review_logs WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM review_cards WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM review_days WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM student_notes WHERE user_id = ?').bind(id),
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
  return {
    title: textTitle(body.title),
    notes_ja: str(body.notes_ja, 'notes_ja', { max: 5000, optional: true }).trim(),
    body: textBody(body.body),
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
    // students' own readings are not edited from here
    db
      .prepare(
        `SELECT t.*, pr.text_version AS profile_text_version, pr.dict_version AS profile_dict_version
           FROM texts t LEFT JOIN text_profiles pr ON pr.text_id = t.id
          WHERE t.id = ? AND ${NOT_PERSONAL}`,
      )
      .bind(id),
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
  const current = await db
    .prepare(`SELECT t.body, t.version FROM texts t WHERE t.id = ? AND ${NOT_PERSONAL}`)
    .bind(id)
    .first<{ body: string; version: number }>();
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

  let summary = { kept: 0, moved: 0, detached: 0 };
  if (changed) {
    const r = await reanchorStatements(db, id, oldPlain, newPlain, version);
    stmts.push(...r.stmts);
    summary = r.summary;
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
       SELECT t.title || ' (copy)', t.notes_ja, t.body, 1, 0, ?2, ?2 FROM texts t WHERE t.id = ?1 AND ${NOT_PERSONAL} RETURNING id`,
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
  // a student's own reading is theirs to delete, not removed from here
  await db.batch(deleteTextsStatements(db, `SELECT t.id FROM texts t WHERE t.id = ? AND ${NOT_PERSONAL}`, id));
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
  const db = c.env.DB;
  const recent = `SELECT m.id FROM comments m JOIN users u ON u.id = m.user_id
                   WHERE m.tag = 'question' AND u.role = 'student' ORDER BY m.created_at DESC LIMIT 300`;
  const [questions, replies] = await db.batch([
    db.prepare(
      `SELECT m.id, m.user_id, m.text_id, m.start, m."end", m.quote, m.body, m.detached, m.created_at,
              u.display_name, u.username, t.title AS text_title
         FROM comments m
         JOIN users u ON u.id = m.user_id
         JOIN texts t ON t.id = m.text_id
        WHERE m.id IN (${recent})
        ORDER BY m.created_at DESC`,
    ),
    db.prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (${recent})`),
  ]);
  return c.json({ questions: withReplies(questions.results as { id: number }[], replies.results as ReplyRow[]) });
});

// ---------- replies to students' comments ----------

function replyBody(v: unknown): string {
  return str(v, 'body', { max: MAX_REPLY_BODY, min: 1 }).trim();
}

adminRoutes.post('/comments/:id/replies', async (c) => {
  const commentId = idParam(c);
  const body = replyBody((await readJson(c)).body);
  const db = c.env.DB;
  const comment = await db.prepare('SELECT id FROM comments WHERE id = ?').bind(commentId).first();
  if (!comment) throw notFound('Comment not found');
  const now = Date.now();
  const reply = await db
    .prepare(
      `INSERT INTO comment_replies (comment_id, author_id, body, created_at, updated_at, seen_at)
       VALUES (?, ?, ?, ?, ?, NULL) RETURNING id, comment_id, body, created_at, updated_at, seen_at`,
    )
    .bind(commentId, c.get('user').id, body, now, now)
    .first();
  return c.json({ reply }, 201);
});

adminRoutes.patch('/replies/:id', async (c) => {
  const id = idParam(c);
  const body = replyBody((await readJson(c)).body);
  // an edited reply counts as new again for the student
  const reply = await c.env.DB.prepare(
    'UPDATE comment_replies SET body = ?, updated_at = ?, seen_at = NULL WHERE id = ? RETURNING id, comment_id, body, created_at, updated_at, seen_at',
  )
    .bind(body, Date.now(), id)
    .first();
  if (!reply) throw notFound('Reply not found');
  return c.json({ reply });
});

adminRoutes.delete('/replies/:id', async (c) => {
  const res = await c.env.DB.prepare('DELETE FROM comment_replies WHERE id = ?').bind(idParam(c)).run();
  if (!res.meta.changes) throw notFound('Reply not found');
  return c.json({ ok: true });
});

// ---------- lesson prep (one student) ----------

const DAY = 86_400_000;

/**
 * Everything one student did in a period: texts they opened, words they
 * saved, and comments they wrote (with replies). The period starts at the
 * last "lesson done" mark (or 7 days ago when there is none), or covers the
 * last 7/30 days, or everything.
 */
adminRoutes.get('/students/:id/prep', async (c) => {
  const id = idParam(c);
  const range = c.req.query('range') ?? 'lesson';
  const db = c.env.DB;
  const now = Date.now();
  const [student, mark] = await db.batch([
    db.prepare("SELECT id, username, display_name, last_login_at FROM users WHERE id = ? AND role = 'student'").bind(id),
    db.prepare('SELECT MAX(marked_at) AS at FROM lesson_marks WHERE user_id = ?').bind(id),
  ]);
  if (!student.results[0]) throw notFound('Student not found');
  const lastLesson = (mark.results[0] as { at: number | null }).at ?? null;
  const since =
    range === 'all' ? 0 : range === '30' ? now - 30 * DAY : range === '7' ? now - 7 * DAY : (lastLesson ?? now - 7 * DAY);

  const commentsSince = 'SELECT id FROM comments WHERE user_id = ?1 AND (created_at >= ?2 OR updated_at >= ?2)';
  const [notes, texts, words, comments, replies, reviewLog, reviewCards, struggling] = await db.batch([
    db.prepare('SELECT body, updated_at FROM student_notes WHERE user_id = ?').bind(id),
    db
      .prepare(
        // texts opened in the period, or worked in (a reader left open across "lesson done")
        `SELECT t.id, t.title, rs.first_opened_at, rs.last_opened_at, (o.user_id IS NOT NULL) AS personal,
                (SELECT COUNT(*) FROM pins p WHERE p.user_id = ?1 AND p.text_id = t.id AND p.created_at >= ?2) AS new_pins,
                (SELECT COUNT(*) FROM comments m WHERE m.user_id = ?1 AND m.text_id = t.id AND m.created_at >= ?2) AS new_comments
           FROM texts t
           LEFT JOIN reading_state rs ON rs.user_id = ?1 AND rs.text_id = t.id
           LEFT JOIN text_owners o ON o.text_id = t.id
          WHERE t.id IN (SELECT text_id FROM reading_state WHERE user_id = ?1 AND last_opened_at >= ?2
                         UNION SELECT text_id FROM pins WHERE user_id = ?1 AND created_at >= ?2
                         UNION SELECT text_id FROM comments WHERE user_id = ?1 AND (created_at >= ?2 OR updated_at >= ?2))
          ORDER BY COALESCE(rs.last_opened_at, 0) DESC`,
      )
      .bind(id, since),
    db
      .prepare(
        `SELECT p.id, p.text_id, p.lemma, p.meaning, p.level, p.sentence, p.detached, p.created_at, t.title AS text_title
           FROM pins p JOIN texts t ON t.id = p.text_id
          WHERE p.user_id = ?1 AND p.created_at >= ?2
          ORDER BY p.created_at DESC
          LIMIT 1000`,
      )
      .bind(id, since),
    db
      .prepare(
        `SELECT m.id, m.text_id, m.start, m."end", m.quote, m.body, m.tag, m.detached, m.created_at, m.updated_at,
                t.title AS text_title
           FROM comments m JOIN texts t ON t.id = m.text_id
          WHERE m.id IN (${commentsSince})
          ORDER BY m.created_at DESC
          LIMIT 500`,
      )
      .bind(id, since),
    db.prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (${commentsSince})`).bind(id, since),
    // review in the period; "remembered" counts answers on cards that were already learned
    // (state 2 = Review), the same way Anki reports true retention
    db
      .prepare(
        `SELECT COUNT(*) AS answers,
                COALESCE(SUM(CASE WHEN state = 2 THEN 1 ELSE 0 END), 0) AS review_answers,
                COALESCE(SUM(CASE WHEN state = 2 AND rating > 1 THEN 1 ELSE 0 END), 0) AS remembered,
                COUNT(DISTINCT CAST((review_at + ${DAY_OFFSET_SQL}) / 86400000 AS INTEGER)) AS days
           FROM review_logs WHERE user_id = ?1 AND review_at >= ?2`,
      )
      .bind(id, since),
    db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1 AND suspended = 0 AND state IN (1, 2, 3) AND due < ?2) AS due,
                (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1 AND suspended = 0) AS cards,
                (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1 AND suspended = 0 AND state = 0) AS unseen`,
      )
      .bind(id, nextDayStart(now)),
    db
      .prepare(
        `SELECT c.lemma, c.lapses, c.reps,
                (SELECT p.meaning FROM pins p WHERE p.user_id = c.user_id AND p.lemma = c.lemma LIMIT 1) AS meaning,
                (SELECT p.level FROM pins p WHERE p.user_id = c.user_id AND p.lemma = c.lemma LIMIT 1) AS level
           FROM review_cards c
          WHERE c.user_id = ?1 AND c.suspended = 0 AND c.lapses > 0
          ORDER BY c.lapses DESC, c.reps DESC
          LIMIT 10`,
      )
      .bind(id),
  ]);

  // the whole sentence around each comment, so the teacher sees the context
  type CommentRow = { id: number; text_id: number; start: number; end: number; detached: number };
  const rows = comments.results as CommentRow[];
  const textIds = [...new Set(rows.map((r) => r.text_id))];
  const plains = new Map<number, string>();
  if (textIds.length) {
    const { results } = await db
      .prepare('SELECT id, body FROM texts WHERE id IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(textIds))
      .all<{ id: number; body: string }>();
    for (const t of results) plains.set(t.id, parseText(t.body).plain);
  }
  const withSentence = rows.map((r) => {
    const plain = plains.get(r.text_id);
    return { ...r, sentence: plain && !r.detached ? sentenceAround(plain, r.start, r.end) : '' };
  });

  return c.json({
    student: student.results[0],
    range,
    since,
    last_lesson_at: lastLesson,
    notes: notes.results[0] ?? null,
    texts: texts.results,
    words: words.results,
    comments: withReplies(withSentence, replies.results as ReplyRow[]),
    review: {
      ...(reviewLog.results[0] as { answers: number; review_answers: number; remembered: number; days: number }),
      ...(reviewCards.results[0] as { due: number; cards: number; unseen: number }),
      struggling: struggling.results,
    },
  });
});

/** "Lesson done": the next lesson-prep period starts now. */
adminRoutes.post('/students/:id/lesson-done', async (c) => {
  const id = idParam(c);
  const db = c.env.DB;
  const exists = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id).first();
  if (!exists) throw notFound('Student not found');
  const at = Date.now();
  await db.prepare('INSERT OR IGNORE INTO lesson_marks (user_id, marked_at) VALUES (?, ?)').bind(id, at).run();
  return c.json({ marked_at: at });
});

/** Undo the latest "lesson done". */
adminRoutes.delete('/students/:id/lesson-done', async (c) => {
  const id = idParam(c);
  await c.env.DB.prepare(
    'DELETE FROM lesson_marks WHERE user_id = ?1 AND marked_at = (SELECT MAX(marked_at) FROM lesson_marks WHERE user_id = ?1)',
  )
    .bind(id)
    .run();
  return c.json({ ok: true });
});

/** The teacher's private notes about a student (e.g. what to work on next time). */
adminRoutes.put('/students/:id/notes', async (c) => {
  const id = idParam(c);
  const body = str((await readJson(c)).body, 'body', { max: 10_000, optional: true });
  const db = c.env.DB;
  const exists = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").bind(id).first();
  if (!exists) throw notFound('Student not found');
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO student_notes (user_id, body, updated_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (user_id) DO UPDATE SET body = ?2, updated_at = ?3`,
    )
    .bind(id, body, now)
    .run();
  return c.json({ ok: true, updated_at: now });
});

// ---------- sentences a class found hard ----------

/**
 * For one text and class: the sentences students marked わからない or 質問,
 * most students first, with what they wrote; and how many words students
 * saved in each sentence.
 */
adminRoutes.get('/reports/sentences', async (c) => {
  const textId = int(c.req.query('text_id'), 'text_id', { min: 1 });
  const classId = int(c.req.query('class_id'), 'class_id', { min: 1 });
  const db = c.env.DB;
  const members = 'SELECT user_id FROM class_members WHERE class_id = ?2';
  const [text, comments, pins] = await db.batch([
    db.prepare('SELECT body FROM texts WHERE id = ?').bind(textId),
    db
      .prepare(
        `SELECT m.id, m.user_id, m.start, m."end", m.body, m.tag, u.display_name
           FROM comments m JOIN users u ON u.id = m.user_id
          WHERE m.text_id = ?1 AND m.detached = 0 AND m.tag IN ('unclear', 'question') AND m.user_id IN (${members})`,
      )
      .bind(textId, classId),
    db
      .prepare(`SELECT p.user_id, p.start, p."end" FROM pins p WHERE p.text_id = ?1 AND p.detached = 0 AND p.user_id IN (${members})`)
      .bind(textId, classId),
  ]);
  if (!text.results[0]) throw notFound('Text not found');
  const plain = parseText((text.results[0] as { body: string }).body).plain;
  type Row = { id: number; user_id: number; start: number; end: number; body: string; tag: string; display_name: string };
  const groups = new Map<string, { sentence: string; start: number; students: Set<number>; savers: Set<number>; comments: Row[] }>();
  for (const m of comments.results as Row[]) {
    const sentence = sentenceAround(plain, m.start, m.end);
    let g = groups.get(sentence);
    if (!g) groups.set(sentence, (g = { sentence, start: m.start, students: new Set(), savers: new Set(), comments: [] }));
    g.students.add(m.user_id);
    g.start = Math.min(g.start, m.start);
    g.comments.push(m);
  }
  // words saved inside the same sentences
  for (const p of pins.results as { user_id: number; start: number; end: number }[]) {
    const g = groups.get(sentenceAround(plain, p.start, p.end));
    g?.savers.add(p.user_id);
  }
  const sentences = [...groups.values()]
    .map((g) => ({
      sentence: g.sentence,
      start: g.start,
      students: g.students.size,
      saved_by: g.savers.size,
      comments: g.comments.map((m) => ({ id: m.id, user_id: m.user_id, display_name: m.display_name, body: m.body, tag: m.tag })),
    }))
    .sort((a, b) => b.students - a.students || a.start - b.start)
    .slice(0, 100);
  return c.json({ sentences });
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
  const [student, text, pins, comments, replies] = await db.batch([
    db.prepare('SELECT id, username, display_name FROM users WHERE id = ?').bind(userId),
    db.prepare('SELECT id, title, notes_ja, body, version, published, updated_at FROM texts WHERE id = ?').bind(textId),
    db.prepare(`SELECT ${PIN_COLUMNS} FROM pins WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(userId, textId),
    db.prepare(`SELECT ${COMMENT_COLUMNS} FROM comments WHERE user_id = ? AND text_id = ? ORDER BY start`).bind(userId, textId),
    db
      .prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (SELECT id FROM comments WHERE user_id = ?1 AND text_id = ?2)`)
      .bind(userId, textId),
  ]);
  if (!student.results[0] || !text.results[0]) throw notFound();
  return c.json({
    student: student.results[0],
    text: text.results[0],
    pins: pins.results,
    comments: withReplies(comments.results as { id: number }[], replies.results as ReplyRow[]),
  });
});
