// API tests: the real Hono app against a local D1 database (Miniflare via
// wrangler's getPlatformProxy). Covers the security acceptance checks.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { getPlatformProxy } from 'wrangler';
import app from '../../server/app';
import type { Env } from '../../server/env';

const ORIGIN = 'http://test.local';
let env: Env;
let dispose: () => Promise<void>;
let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'bbl-d1-'));
  const proxy = await getPlatformProxy<Env>({
    configPath: path.join(__dirname, 'wrangler.test.toml'),
    persist: { path: dir },
  });
  env = proxy.env;
  dispose = proxy.dispose;
});

afterAll(async () => {
  await dispose?.();
  rmSync(dir, { recursive: true, force: true });
});

interface Res {
  status: number;
  body: any;
  cookie?: string;
}

async function call(method: string, url: string, body?: unknown, opts: { cookie?: string; origin?: string | null; type?: string; ip?: string } = {}): Promise<Res> {
  const headers: Record<string, string> = { 'CF-Connecting-IP': opts.ip ?? '10.0.0.1' };
  if (opts.origin !== null) headers.Origin = opts.origin ?? ORIGIN;
  if (body !== undefined) headers['Content-Type'] = opts.type ?? 'application/json';
  if (opts.cookie) headers.Cookie = opts.cookie;
  const res = await app.fetch(
    new Request(ORIGIN + '/api' + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }),
    env,
  );
  const set = res.headers.get('set-cookie');
  return { status: res.status, body: await res.json().catch(() => null), cookie: set ? set.split(';')[0] : undefined };
}

async function login(username: string, password: string, ip?: string): Promise<string> {
  const r = await call('POST', '/auth/login', { username, password }, { ip });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.cookie!;
}

let teacher: string;
let classA: number;
let classB: number;
let studentA: { id: number; username: string };
let studentA2: { id: number; username: string };
let studentB: { id: number; username: string };
let textA: number;
const PLAIN_A = 'Library Day\n\nKen went to the library. He wanted to look up a word.\n\nThe library was quiet, and the word was easy.';
const span = (plain: string, quote: string) => ({ start: plain.indexOf(quote), end: plain.indexOf(quote) + quote.length });
let textB: number;
let draftA: number;

describe('accounts', () => {
  it('the shared password does not open the instructor account', async () => {
    for (const u of ['teacher', 'Teacher', ' TEACHER ']) {
      const r = await call('POST', '/auth/login', { username: u, password: 'shared-test-pw' }, { ip: '10.9.9.9' });
      expect(r.status).toBe(401);
    }
  });

  it('the instructor signs in with INSTRUCTOR_PASSWORD; the row is created on first login', async () => {
    teacher = await login(' teacher ', 'instructor-test-pw');
    const me = await call('GET', '/auth/me', undefined, { cookie: teacher });
    expect(me.body.user).toMatchObject({ username: 'teacher', role: 'instructor' });
  });

  it('only stores a SHA-256 hash of the session token', async () => {
    const token = teacher.split('=')[1];
    const row = await env.DB.prepare('SELECT token_hash FROM sessions').all<{ token_hash: string }>();
    expect(row.results.some((r) => r.token_hash === token)).toBe(false);
    expect(row.results.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash))).toBe(true);
  });

  it('sets an HttpOnly, Secure, SameSite=Lax cookie', async () => {
    const res = await app.fetch(
      new Request(ORIGIN + '/api/auth/login', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'teacher', password: 'instructor-test-pw' }),
      }),
      env,
    );
    const c = res.headers.get('set-cookie') ?? '';
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/Secure/);
    expect(c).toMatch(/SameSite=Lax/);
    expect(c).toMatch(/Max-Age=2592000/);
  });

  it('rejects requests without a matching Origin or without JSON', async () => {
    expect((await call('POST', '/admin/classes', { name: 'x' }, { cookie: teacher, origin: null })).status).toBe(403);
    expect((await call('POST', '/admin/classes', { name: 'x' }, { cookie: teacher, origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('POST', '/admin/classes', { name: 'x' }, { cookie: teacher, type: 'text/plain' })).status).toBe(415);
  });

  it('requires a session for every API route', async () => {
    expect((await call('GET', '/texts')).status).toBe(401);
    expect((await call('GET', '/admin/overview')).status).toBe(401);
  });
});

describe('classes and students', () => {
  it('bulk-adding 40 names gives 40 unique word-word-digit usernames', async () => {
    const r1 = await call('POST', '/admin/classes', { name: 'Class A' }, { cookie: teacher });
    classA = r1.body.class.id;
    const r2 = await call('POST', '/admin/classes', { name: 'Class B' }, { cookie: teacher });
    classB = r2.body.class.id;
    const names = Array.from({ length: 40 }, (_, i) => `Student name ${i + 1}`);
    const r = await call('POST', `/admin/classes/${classA}/students`, { names }, { cookie: teacher });
    expect(r.status).toBe(201);
    const usernames: string[] = r.body.students.map((s: { username: string }) => s.username);
    expect(usernames).toHaveLength(40);
    expect(new Set(usernames).size).toBe(40);
    for (const u of usernames) expect(u).toMatch(/^[a-z]{3,6}-[a-z]{3,6}-[2-9]{2}$/);
    studentA = r.body.students[0];
    studentA2 = r.body.students[1];
    const slips = await call('GET', `/admin/classes/${classA}/slips`, undefined, { cookie: teacher });
    expect(slips.body.students).toHaveLength(40);
    expect(slips.body.shared_password).toBe('shared-test-pw');
  });

  it('adds numbered slots: "3" gives Student 01..03', async () => {
    const r = await call('POST', `/admin/classes/${classB}/students`, { count: 3 }, { cookie: teacher });
    expect(r.body.students.map((s: { display_name: string }) => s.display_name)).toEqual(['Student 01', 'Student 02', 'Student 03']);
    studentB = r.body.students[0];
  });

  it('students sign in with the shared password; username is trimmed and case-insensitive', async () => {
    await login(`  ${studentA.username.toUpperCase()} `, 'shared-test-pw');
  });

  it('a student can have their own password; the shared one then stops working for them only', async () => {
    const path = `/admin/students/${studentA2.id}/password`;
    const before = await login(studentA2.username, 'shared-test-pw');
    expect((await call('PUT', path, { password: 'short' }, { cookie: teacher })).status).toBe(400);
    expect((await call('PUT', path, { password: 'Own-test-pw1' }, { cookie: before })).status).toBe(403);
    expect((await call('PUT', path, { password: 'Own-test-pw1' }, { cookie: teacher })).body).toEqual({ ok: true, own_password: 1 });

    // logged out everywhere, and only the new password works (capitals matter)
    expect((await call('GET', '/auth/me', undefined, { cookie: before })).status).toBe(401);
    for (const password of ['shared-test-pw', 'own-test-pw1']) {
      expect((await call('POST', '/auth/login', { username: studentA2.username, password }, { ip: '10.9.9.8' })).status).toBe(401);
    }
    await login(studentA2.username, 'Own-test-pw1');
    await login(studentA.username, 'shared-test-pw');

    // the teacher sees that there is one, never what it is
    const cls = await call('GET', `/admin/classes/${classA}`, undefined, { cookie: teacher });
    const row = cls.body.students.find((s: { id: number }) => s.id === studentA2.id);
    expect(row.own_password).toBe(1);
    expect(JSON.stringify(cls.body)).not.toMatch(/pbkdf2|Own-test-pw1/);

    expect((await call('PUT', path, { password: null }, { cookie: teacher })).body.own_password).toBe(0);
    await login(studentA2.username, 'shared-test-pw');
  });

  it('students cannot use the admin API', async () => {
    const s = await login(studentA.username, 'shared-test-pw');
    expect((await call('GET', '/admin/overview', undefined, { cookie: s })).status).toBe(403);
    expect((await call('POST', `/admin/classes/${classA}/students`, { count: 1 }, { cookie: s })).status).toBe(403);
  });
});

describe('texts and access control', () => {
  let a: string;
  let a2: string;
  let b: string;

  beforeAll(async () => {
    const body = '# Library Day\n\nKen went to the library. He wanted to look up a word.\n\nThe library was quiet, and the word was easy.';
    textA = (await call('POST', '/admin/texts', { title: 'A text', body, class_ids: [classA], published: true }, { cookie: teacher })).body.id;
    textB = (await call('POST', '/admin/texts', { title: 'B text', body: 'Only for class B.', class_ids: [classB], published: true }, { cookie: teacher })).body.id;
    draftA = (await call('POST', '/admin/texts', { title: 'Draft', body: 'Not yet.', class_ids: [classA], published: false }, { cookie: teacher })).body.id;
    a = await login(studentA.username, 'shared-test-pw');
    a2 = await login(studentA2.username, 'shared-test-pw');
    b = await login(studentB.username, 'shared-test-pw');
  });

  it('a student sees only published texts of their own classes', async () => {
    const list = await call('GET', '/texts', undefined, { cookie: a });
    expect(list.body.texts.map((t: { id: number }) => t.id)).toEqual([textA]);
    expect((await call('GET', `/texts/${textA}`, undefined, { cookie: a })).status).toBe(200);
  });

  it("a student can't fetch another class's text or a draft", async () => {
    expect((await call('GET', `/texts/${textB}`, undefined, { cookie: a })).status).toBe(404);
    expect((await call('GET', `/texts/${draftA}`, undefined, { cookie: a })).status).toBe(404);
    expect((await call('POST', `/texts/${textB}/pins`, { lemma: 'only', start: 0, end: 4 }, { cookie: a })).status).toBe(404);
  });

  it("a student can't see or change another student's pins and comments", async () => {
    const pin = await call('POST', `/texts/${textA}/pins`, { lemma: 'go', ...span(PLAIN_A, 'went'), meaning: '行く', level: 'A1' }, { cookie: a });
    expect(pin.status).toBe(201);
    expect(pin.body.pin.quote).toBe('went');
    const c = await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN_A, 'Ken went to the library.'), body: 'わからない', tag: 'question' }, { cookie: a });
    expect(c.body.comment.quote).toBe('Ken went to the library.');
    expect(c.status).toBe(201);

    // the other student in the same class sees none of it
    const other = await call('GET', `/texts/${textA}`, undefined, { cookie: a2 });
    expect(other.body.pins).toEqual([]);
    expect(other.body.comments).toEqual([]);
    expect((await call('GET', '/pins', undefined, { cookie: a2 })).body.pins).toEqual([]);
    expect((await call('GET', '/comments', undefined, { cookie: b })).body.comments).toEqual([]);
    // ...and cannot delete or edit it
    expect((await call('DELETE', `/pins/${pin.body.pin.id}`, undefined, { cookie: a2 })).status).toBe(404);
    expect((await call('PATCH', `/comments/${c.body.comment.id}`, { body: 'hacked', tag: '' }, { cookie: b })).status).toBe(404);
    expect((await call('DELETE', `/comments/${c.body.comment.id}`, undefined, { cookie: a2 })).status).toBe(404);
    // still there for the owner
    const mine = await call('GET', `/texts/${textA}`, undefined, { cookie: a });
    expect(mine.body.pins).toHaveLength(1);
    expect(mine.body.comments[0].body).toBe('わからない');
  });

  it('limits comment spans to 500 characters', async () => {
    const long = 'word '.repeat(150);
    const t = (await call('POST', '/admin/texts', { title: 'Long', body: long, class_ids: [classA], published: true }, { cookie: teacher })).body.id;
    const r = await call('POST', `/texts/${t}/comments`, { start: 0, end: 600, body: 'x' }, { cookie: a });
    expect(r.status).toBe(400);
  });

  it('the teacher sees questions in the inbox and pin reports', async () => {
    const q = await call('GET', '/admin/reports/questions', undefined, { cookie: teacher });
    expect(q.body.questions[0]).toMatchObject({ body: 'わからない', text_id: textA });
    const w = await call('GET', `/admin/reports/pins?text_id=${textA}&class_id=${classA}`, undefined, { cookie: teacher });
    expect(w.body.words).toEqual([{ lemma: 'go', students: 1, level: 'A1', meaning: '行く' }]);
    const u = await call('GET', `/admin/reports/unopened?text_id=${textA}&class_id=${classA}`, undefined, { cookie: teacher });
    expect(u.body.students.length).toBe(38); // 40 minus the two who opened it
  });

  it('after a text edit, comments stay on their words; unmatched ones are detached', async () => {
    const s = await login(studentA2.username, 'shared-test-pw');
    const keep = await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN_A, 'look up'), body: 'look up?', tag: '' }, { cookie: s });
    expect(keep.body.comment.quote).toBe('look up');
    const gone = await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN_A, 'quiet'), body: 'quiet?', tag: 'unclear' }, { cookie: s });
    expect(gone.body.comment.quote).toBe('quiet');

    const edited = '# Library Day\n\nOn Monday, Ken went to the big library. He needed to look up a word.\n\nThe library was busy, and the word was easy.';
    const r = await call('PUT', `/admin/texts/${textA}`, { title: 'A text', body: edited, class_ids: [classA], published: true }, { cookie: teacher });
    expect(r.body.changed).toBe(true);
    expect(r.body.version).toBe(2);

    const after = await call('GET', `/texts/${textA}`, undefined, { cookie: s });
    const plain = 'Library Day\n\nOn Monday, Ken went to the big library. He needed to look up a word.\n\nThe library was busy, and the word was easy.';
    const k = after.body.comments.find((c: { id: number }) => c.id === keep.body.comment.id);
    const g = after.body.comments.find((c: { id: number }) => c.id === gone.body.comment.id);
    expect(k.detached).toBe(0);
    expect(plain.slice(k.start, k.end)).toBe('look up');
    expect(g.detached).toBe(1);
    expect(g.body).toBe('quiet?'); // never deleted

    // the other student's pin on "went" moved too
    const ap = await call('GET', `/texts/${textA}`, undefined, { cookie: a });
    expect(plain.slice(ap.body.pins[0].start, ap.body.pins[0].end)).toBe('went');
  });
});

describe('my readings', () => {
  let a: string;
  let a2: string;
  let mine: number;
  const BODY = 'Tom found a key under the old bench.\n\nHe gave it to his teacher.';
  const PLAIN = BODY;

  beforeAll(async () => {
    a = await login(studentA.username, 'shared-test-pw', '10.4.4.1');
    a2 = await login(studentA2.username, 'shared-test-pw', '10.4.4.2');
  });

  it('a student adds a reading; it is listed on Home as their own', async () => {
    const r = await call('POST', '/my-texts', { title: 'Textbook p.12', body: BODY }, { cookie: a });
    expect(r.status).toBe(201);
    mine = r.body.id;
    const list = await call('GET', '/texts', undefined, { cookie: a });
    const texts: { id: number; personal: number; title: string }[] = list.body.texts;
    expect(texts.find((t) => t.id === mine)).toMatchObject({ personal: 1, title: 'Textbook p.12' });
    expect(texts.find((t) => t.id === textA)).toMatchObject({ personal: 0 });
    const read = await call('GET', `/texts/${mine}`, undefined, { cookie: a });
    expect(read.body.text).toMatchObject({ id: mine, owner_id: studentA.id });
  });

  it('saved words and comments work on it, and it shows in My words', async () => {
    const pin = await call('POST', `/texts/${mine}/pins`, { lemma: 'find', ...span(PLAIN, 'found'), meaning: '見つける', level: 'A1' }, { cookie: a });
    expect(pin.status).toBe(201);
    const q = await call('POST', `/texts/${mine}/comments`, { ...span(PLAIN, 'old bench'), body: 'bench?', tag: 'question' }, { cookie: a });
    expect(q.status).toBe(201);
    const words = await call('GET', '/pins', undefined, { cookie: a });
    expect(words.body.pins.find((p: { text_id: number }) => p.text_id === mine)).toMatchObject({ lemma: 'find', text_title: 'Textbook p.12' });
  });

  it("nobody else can read, change or delete a student's reading", async () => {
    expect((await call('GET', `/texts/${mine}`, undefined, { cookie: a2 })).status).toBe(404);
    expect((await call('GET', `/my-texts/${mine}`, undefined, { cookie: a2 })).status).toBe(404);
    expect((await call('PUT', `/my-texts/${mine}`, { title: 'x', body: 'hacked' }, { cookie: a2 })).status).toBe(404);
    expect((await call('DELETE', `/my-texts/${mine}`, undefined, { cookie: a2 })).status).toBe(404);
    expect((await call('POST', `/texts/${mine}/pins`, { lemma: 'tom', start: 0, end: 3 }, { cookie: a2 })).status).toBe(404);
    const list = await call('GET', '/texts', undefined, { cookie: a2 });
    expect(list.body.texts.map((t: { id: number }) => t.id)).not.toContain(mine);
    // the teacher can't edit or delete it from the instructor area either
    expect((await call('GET', `/admin/texts/${mine}`, undefined, { cookie: teacher })).status).toBe(404);
    expect((await call('PUT', `/admin/texts/${mine}`, { title: 'x', body: 'y', class_ids: [classA], published: true }, { cookie: teacher })).status).toBe(404);
    await call('DELETE', `/admin/texts/${mine}`, undefined, { cookie: teacher });
    expect((await call('GET', `/texts/${mine}`, undefined, { cookie: a })).status).toBe(200);
  });

  it('the teacher sees it on the student page and its question in the inbox, not in the texts list', async () => {
    const overview = await call('GET', '/admin/overview', undefined, { cookie: teacher });
    expect(overview.body.texts.map((t: { id: number }) => t.id)).not.toContain(mine);
    // each class's first student (for the 1-on-1 quick links)
    const withStudents = overview.body.classes.find((c: { student_count: number }) => c.student_count > 0);
    expect(withStudents.first_student_id).toEqual(expect.any(Number));
    const page = await call('GET', `/admin/students/${studentA.id}`, undefined, { cookie: teacher });
    expect(page.body.texts.find((t: { id: number }) => t.id === mine)).toMatchObject({ personal: 1, pin_count: 1, comment_count: 1 });
    const view = await call('GET', `/admin/view?user_id=${studentA.id}&text_id=${mine}`, undefined, { cookie: teacher });
    expect(view.body.text.body).toBe(BODY);
    const inbox = await call('GET', '/admin/reports/questions', undefined, { cookie: teacher });
    expect(inbox.body.questions[0]).toMatchObject({ text_id: mine, body: 'bench?', text_title: 'Textbook p.12' });
    const roster = await call('GET', `/admin/classes/${classA}`, undefined, { cookie: teacher });
    expect(roster.body.students.find((s: { id: number }) => s.id === studentA.id).reading_count).toBe(1);
  });

  it('editing a reading keeps saved words on their words', async () => {
    const edited = 'Yesterday Tom found a small key under the old bench.\n\nHe gave it to his teacher.';
    const r = await call('PUT', `/my-texts/${mine}`, { title: 'Textbook p.12-13', body: edited }, { cookie: a });
    expect(r.body).toMatchObject({ changed: true, version: 2 });
    const after = await call('GET', `/texts/${mine}`, undefined, { cookie: a });
    expect(after.body.text.title).toBe('Textbook p.12-13');
    expect(edited.slice(after.body.pins[0].start, after.body.pins[0].end)).toBe('found');
    expect(edited.slice(after.body.comments[0].start, after.body.comments[0].end)).toBe('old bench');
  });

  it('rejects empty and overlong readings', async () => {
    expect((await call('POST', '/my-texts', { title: 'Empty', body: '   ' }, { cookie: a })).status).toBe(400);
    expect((await call('POST', '/my-texts', { title: '', body: 'Some text.' }, { cookie: a })).status).toBe(400);
    expect((await call('POST', '/my-texts', { title: 'Long', body: 'word '.repeat(10_001) }, { cookie: a })).status).toBe(400);
  });

  it('in student mode the instructor sees published class texts and their own readings, never drafts or students’ readings', async () => {
    const own = (await call('POST', '/my-texts', { title: 'Teacher reading', body: 'Hello there.' }, { cookie: teacher })).body.id;
    const all = await call('GET', '/texts', undefined, { cookie: teacher });
    const ids: number[] = all.body.texts.map((t: { id: number }) => t.id);
    expect(ids).toEqual(expect.arrayContaining([textA, textB, own]));
    expect(ids).not.toContain(draftA);
    expect(ids).not.toContain(mine);
    const onlyB = await call('GET', `/texts?class=${classB}`, undefined, { cookie: teacher });
    expect(onlyB.body.texts.filter((t: { personal: number }) => !t.personal).map((t: { id: number }) => t.id)).toEqual([textB]);
    expect(onlyB.body.texts.filter((t: { personal: number }) => t.personal).map((t: { id: number }) => t.id)).toEqual([own]);
    // the instructor's own reading is not one of the class texts either
    const overview = await call('GET', '/admin/overview', undefined, { cookie: teacher });
    expect(overview.body.texts.map((t: { id: number }) => t.id)).not.toContain(own);
    await call('DELETE', `/my-texts/${own}`, undefined, { cookie: teacher });
  });

  it('deleting a reading removes it with its words and comments', async () => {
    expect((await call('DELETE', `/my-texts/${mine}`, undefined, { cookie: a })).status).toBe(200);
    expect((await call('GET', `/texts/${mine}`, undefined, { cookie: a })).status).toBe(404);
    const left = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM pins WHERE text_id = ?1) + (SELECT COUNT(*) FROM comments WHERE text_id = ?1)
            + (SELECT COUNT(*) FROM text_owners WHERE text_id = ?1) + (SELECT COUNT(*) FROM texts WHERE id = ?1) AS n`,
    )
      .bind(mine)
      .first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});

describe('replies and lesson prep', () => {
  // textA after the edit test above
  const PLAIN = 'Library Day\n\nOn Monday, Ken went to the big library. He needed to look up a word.\n\nThe library was busy, and the word was easy.';
  let a: string;
  let a2: string;
  let qId: number;
  let busyPin = 0;

  beforeAll(async () => {
    a = await login(studentA.username, 'shared-test-pw', '10.6.6.1');
    a2 = await login(studentA2.username, 'shared-test-pw', '10.6.6.2');
  });

  const unread = async (cookie: string) => (await call('GET', '/replies/unread', undefined, { cookie })).body.count;

  it('the teacher replies to a question; the student sees it once as new', async () => {
    const before = (await call('GET', '/admin/overview', undefined, { cookie: teacher })).body.question_count;
    const q = await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN, 'the word was easy'), body: 'easy の意味は？', tag: 'question' }, { cookie: a });
    qId = q.body.comment.id;
    expect((await call('GET', '/admin/overview', undefined, { cookie: teacher })).body.question_count).toBe(before + 1);

    const r = await call('POST', `/admin/comments/${qId}/replies`, { body: 'It means 簡単.' }, { cookie: teacher });
    expect(r.status).toBe(201);
    expect((await call('GET', '/admin/overview', undefined, { cookie: teacher })).body.question_count).toBe(before);
    expect(await unread(a)).toBe(1);

    // first visit: the reply comes back as new, and is then marked seen
    const first = await call('GET', `/texts/${textA}`, undefined, { cookie: a });
    const mine = first.body.comments.find((c: { id: number }) => c.id === qId);
    expect(mine.replies).toEqual([expect.objectContaining({ body: 'It means 簡単.', seen_at: null })]);
    expect(await unread(a)).toBe(0);
    const again = await call('GET', `/texts/${textA}`, undefined, { cookie: a });
    expect(again.body.comments.find((c: { id: number }) => c.id === qId).replies[0].seen_at).toBeGreaterThan(0);

    // an edited reply is new again; My comments shows it and marks it seen
    await call('PATCH', `/admin/replies/${r.body.reply.id}`, { body: 'It means 簡単 (not difficult).' }, { cookie: teacher });
    expect(await unread(a)).toBe(1);
    const list = await call('GET', '/comments', undefined, { cookie: a });
    expect(list.body.comments.find((c: { id: number }) => c.id === qId).replies[0]).toMatchObject({ body: 'It means 簡単 (not difficult).', seen_at: null });
    expect(await unread(a)).toBe(0);

    // the inbox shows the reply
    const inbox = await call('GET', '/admin/reports/questions', undefined, { cookie: teacher });
    expect(inbox.body.questions.find((x: { id: number }) => x.id === qId).replies).toHaveLength(1);
  });

  it("only the instructor can reply, and other students never see someone else's replies", async () => {
    expect((await call('POST', `/admin/comments/${qId}/replies`, { body: 'x' }, { cookie: a })).status).toBe(403);
    const other = await call('GET', `/texts/${textA}`, undefined, { cookie: a2 });
    expect(other.body.comments.map((c: { id: number }) => c.id)).not.toContain(qId);
    expect(await unread(a2)).toBe(0);
    expect((await call('POST', '/admin/comments/999999/replies', { body: 'x' }, { cookie: teacher })).status).toBe(404);
    expect((await call('POST', `/admin/comments/${qId}/replies`, { body: '  ' }, { cookie: teacher })).status).toBe(400);
  });

  it('deleting a comment deletes its replies', async () => {
    const c = await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN, 'busy'), body: 'busy?', tag: 'unclear' }, { cookie: a });
    await call('POST', `/admin/comments/${c.body.comment.id}/replies`, { body: '忙しい / crowded' }, { cookie: teacher });
    await call('DELETE', `/comments/${c.body.comment.id}`, undefined, { cookie: a });
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM comment_replies WHERE comment_id = ?').bind(c.body.comment.id).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });

  it('lesson prep shows what the student did since the last lesson', async () => {
    const all = await call('GET', `/admin/students/${studentA.id}/prep?range=all`, undefined, { cookie: teacher });
    expect(all.status).toBe(200);
    expect(all.body.words.map((w: { lemma: string }) => w.lemma)).toContain('go');
    expect(all.body.comments.find((c: { id: number }) => c.id === qId).replies).toHaveLength(1);
    expect(all.body.texts.map((t: { id: number }) => t.id)).toContain(textA);

    await call('POST', `/admin/students/${studentA.id}/lesson-done`, {}, { cookie: teacher });
    const fresh = await call('GET', `/admin/students/${studentA.id}/prep`, undefined, { cookie: teacher });
    expect(fresh.body.last_lesson_at).toBeGreaterThan(0);
    expect(fresh.body.words).toEqual([]);
    expect(fresh.body.comments).toEqual([]);

    // new activity after the mark shows up
    await new Promise((r) => setTimeout(r, 5));
    const busy = await call('POST', `/texts/${textA}/pins`, { lemma: 'busy', ...span(PLAIN, 'busy'), meaning: '忙しい', level: 'A1' }, { cookie: a });
    const after = await call('GET', `/admin/students/${studentA.id}/prep`, undefined, { cookie: teacher });
    expect(after.body.words.map((w: { lemma: string }) => w.lemma)).toEqual(['busy']);
    // the text counts as worked on even though it was opened before the mark
    expect(after.body.texts.map((t: { id: number }) => t.id)).toEqual([textA]);
    expect(after.body.texts[0].new_pins).toBe(1);

    // undo goes back to "no lesson yet" (last 7 days)
    await call('DELETE', `/admin/students/${studentA.id}/lesson-done`, undefined, { cookie: teacher });
    expect((await call('GET', `/admin/students/${studentA.id}/prep`, undefined, { cookie: teacher })).body.last_lesson_at).toBeNull();
    busyPin = busy.body.pin.id;
  });

  it('keeps private notes per student, for the instructor only', async () => {
    await call('PUT', `/admin/students/${studentA.id}/notes`, { body: 'Review past tense.' }, { cookie: teacher });
    const p = await call('GET', `/admin/students/${studentA.id}/prep`, undefined, { cookie: teacher });
    expect(p.body.notes.body).toBe('Review past tense.');
    expect((await call('GET', `/admin/students/${studentA.id}/prep`, undefined, { cookie: a })).status).toBe(403);
    expect((await call('PUT', `/admin/students/${studentA.id}/notes`, { body: 'x' }, { cookie: a })).status).toBe(403);
  });

  it('the hard-sentences report groups わからない and 質問 by sentence, most students first', async () => {
    await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN, 'needed'), body: 'needed?', tag: 'unclear' }, { cookie: a2 });
    await call('POST', `/texts/${textA}/comments`, { ...span(PLAIN, 'look up a word'), body: 'look up とは？', tag: 'question' }, { cookie: a });
    const r = await call('GET', `/admin/reports/sentences?text_id=${textA}&class_id=${classA}`, undefined, { cookie: teacher });
    expect(r.status).toBe(200);
    expect(r.body.sentences[0]).toMatchObject({ sentence: 'He needed to look up a word.', students: 2 });
    expect(r.body.sentences[0].comments.map((m: { body: string }) => m.body).sort()).toEqual(['look up とは？', 'needed?']);
    const easy = r.body.sentences.find((s: { sentence: string }) => s.sentence === 'The library was busy, and the word was easy.');
    expect(easy).toMatchObject({ students: 1, saved_by: 1 }); // studentA's question, and their saved "busy"
    // leave studentA with the single pin later tests expect
    await call('DELETE', `/pins/${busyPin}`, undefined, { cookie: a });
  });
});

describe('word-level profiles', () => {
  const summary = (v: number) => ({
    text_version: v,
    dict_version: 'test-dict',
    tokens: 20,
    within_b1: 0.95,
    above_b1: 1,
    counts: { A1: 15, A2: 2, B1: 2, B2: 1, C1: 0, C2: 0, none: 0 },
  });

  it('the instructor stores a text’s summary; lists show it while it matches the text version', async () => {
    const t = await call('GET', `/admin/texts/${textA}`, undefined, { cookie: teacher });
    const v = t.body.text.version;
    expect(t.body.text.profile_text_version).toBeNull();
    expect((await call('PUT', `/texts/${textA}/profile`, summary(v), { cookie: teacher })).status).toBe(200);
    const ov = await call('GET', '/admin/overview', undefined, { cookie: teacher });
    expect(ov.body.texts.find((x: { id: number }) => x.id === textA)).toMatchObject({ within_b1: 0.95, above_b1: 1 });
    const s = await login(studentA.username, 'shared-test-pw', '10.9.1.1');
    const home = await call('GET', '/texts', undefined, { cookie: s });
    expect(home.body.texts.find((x: { id: number }) => x.id === textA)).toMatchObject({ within_b1: 0.95, above_b1: 1 });
    const read = await call('GET', `/texts/${textA}`, undefined, { cookie: s });
    expect(read.body.text).toMatchObject({ profile_text_version: v, profile_dict_version: 'test-dict' });
  });

  it('refuses an outdated version, bad numbers, and students storing class texts', async () => {
    const v = (await call('GET', `/admin/texts/${textA}`, undefined, { cookie: teacher })).body.text.version;
    expect((await call('PUT', `/texts/${textA}/profile`, summary(v - 1), { cookie: teacher })).status).toBe(409);
    expect((await call('PUT', `/texts/${textA}/profile`, { ...summary(v), within_b1: 1.5 }, { cookie: teacher })).status).toBe(400);
    expect((await call('PUT', `/texts/${textA}/profile`, { ...summary(v), counts: { A1: -1 } }, { cookie: teacher })).status).toBe(400);
    const s = await login(studentA.username, 'shared-test-pw', '10.9.1.2');
    expect((await call('PUT', `/texts/${textA}/profile`, summary(v), { cookie: s })).status).toBe(403);
  });

  it('a student stores the summary of their own reading', async () => {
    const s = await login(studentA.username, 'shared-test-pw', '10.9.1.3');
    const id = (await call('POST', '/my-texts', { title: 'Profiled', body: 'A short page.' }, { cookie: s })).body.id;
    expect((await call('PUT', `/texts/${id}/profile`, summary(1), { cookie: s })).status).toBe(200);
    const home = await call('GET', '/texts', undefined, { cookie: s });
    expect(home.body.texts.find((x: { id: number }) => x.id === id)).toMatchObject({ personal: 1, above_b1: 1 });
    // editing the reading makes the stored summary out of date (lists stop showing it)
    await call('PUT', `/my-texts/${id}`, { title: 'Profiled', body: 'A longer page now.' }, { cookie: s });
    const after = await call('GET', '/texts', undefined, { cookie: s });
    expect(after.body.texts.find((x: { id: number }) => x.id === id).above_b1).toBeNull();
    await call('DELETE', `/my-texts/${id}`, undefined, { cookie: s });
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM text_profiles WHERE text_id = ?').bind(id).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});

describe('review (FSRS)', () => {
  const PLAIN = 'Library Day\n\nOn Monday, Ken went to the big library. He needed to look up a word.\n\nThe library was busy, and the word was easy.';
  let r: string;
  let reviewer: { id: number; username: string };
  const pins: Record<string, number> = {};

  beforeAll(async () => {
    reviewer = (await call('POST', `/admin/classes/${classA}/students`, { names: ['Reviewer'] }, { cookie: teacher })).body.students[0];
    r = await login(reviewer.username, 'shared-test-pw', '10.8.8.1');
    for (const [w, lemma, meaning] of [
      ['library', 'library', '図書館'],
      ['needed', 'need', '必要とする'],
      ['busy', 'busy', '忙しい'],
    ]) {
      const p = await call('POST', `/texts/${textA}/pins`, { lemma, ...span(PLAIN, w), meaning, level: 'A1', sentence: `sentence with ${w}` }, { cookie: r });
      pins[lemma] = p.body.pin.id;
    }
  });

  const queue = async () => (await call('GET', '/review/queue', undefined, { cookie: r })).body;
  const summary = async () => (await call('GET', '/review/summary', undefined, { cookie: r })).body;

  it('every saved word becomes a new card with its sentence', async () => {
    const s = await summary();
    expect(s).toMatchObject({ has_cards: true, new: 3, due: 0, done_today: 0, streak: 0, reviewed: false });
    const q = await queue();
    expect(q.cards.map((c: { lemma: string }) => c.lemma)).toEqual(['library', 'need', 'busy']);
    expect(q.cards[0]).toMatchObject({ state: 0, info: { meaning: '図書館', sentence: 'sentence with library', quote: 'library' } });
    expect(Object.keys(q.cards[0].preview)).toEqual(['1', '2', '3', '4']);
  });

  it('answering moves a card through learning to review, logging every answer', async () => {
    const card = (await queue()).cards[0];
    const a1 = await call('POST', `/review/${card.id}/answer`, { rating: 3, duration_ms: 2500 }, { cookie: r });
    expect(a1.status).toBe(200);
    expect(a1.body.card.state).toBe(1); // learning: back in 10 minutes
    expect(a1.body.card.due - a1.body.now).toBe(10 * 60_000);
    const a2 = await call('POST', `/review/${card.id}/answer`, { rating: 4 }, { cookie: r });
    expect(a2.body.card.state).toBe(2); // review: days later
    expect(a2.body.card.due - a2.body.now).toBeGreaterThan(86_400_000);
    const logs = await env.DB.prepare('SELECT rating, state, duration_ms FROM review_logs WHERE card_id = ? ORDER BY id').bind(card.id).all();
    expect(logs.results).toEqual([
      { rating: 3, state: 0, duration_ms: 2500 },
      { rating: 4, state: 1, duration_ms: 0 },
    ]);
    const s = await summary();
    expect(s).toMatchObject({ done_today: 2, streak: 1, new: 2, reviewed: true });
    expect(s.week.done[s.week.today]).toBe(true);
    expect(s.week.done.filter(Boolean)).toHaveLength(1);
  });

  it('respects the daily limit for new cards', async () => {
    await call('PUT', '/me/settings', { settings: { reviewNew: 2 } }, { cookie: r });
    let q = await queue();
    expect(q.cards.filter((c: { state: number }) => c.state === 0)).toHaveLength(1); // one of two already used today
    await call('POST', `/review/${q.cards.find((c: { state: number }) => c.state === 0).id}/answer`, { rating: 1 }, { cookie: r });
    q = await queue();
    expect(q.cards.filter((c: { state: number }) => c.state === 0)).toHaveLength(0);
    // the card answered もう一度 is still in today's queue (learning)
    expect(q.cards.filter((c: { state: number }) => c.state === 1)).toHaveLength(1);
    await call('PUT', '/me/settings', { settings: {} }, { cookie: r });
  });

  it('rejects bad answers and other people’s cards', async () => {
    const card = (await queue()).cards[0];
    expect((await call('POST', `/review/${card.id}/answer`, { rating: 5 }, { cookie: r })).status).toBe(400);
    const other = await login(studentA2.username, 'shared-test-pw', '10.8.8.2');
    expect((await call('POST', `/review/${card.id}/answer`, { rating: 3 }, { cookie: other })).status).toBe(404);
    expect((await call('POST', `/review/${card.id}/suspend`, { suspended: true }, { cookie: other })).status).toBe(404);
  });

  it('覚えた takes a card out; saving the word again brings it back', async () => {
    const busy = (await queue()).cards.find((c: { lemma: string }) => c.lemma === 'busy');
    await call('POST', `/review/${busy.id}/suspend`, { suspended: true }, { cookie: r });
    expect((await queue()).cards.map((c: { lemma: string }) => c.lemma)).not.toContain('busy');
    await call('POST', `/texts/${textA}/pins`, { lemma: 'busy', start: PLAIN.lastIndexOf('easy'), end: PLAIN.lastIndexOf('easy') + 4 }, { cookie: r });
    const card = await env.DB.prepare('SELECT suspended FROM review_cards WHERE id = ?').bind(busy.id).first<{ suspended: number }>();
    expect(card!.suspended).toBe(0);
  });

  it('removing the last saved copy of a word takes its card out of review, keeping its history', async () => {
    await call('DELETE', `/pins/${pins.library}`, undefined, { cookie: r });
    const card = await env.DB.prepare("SELECT suspended, reps FROM review_cards WHERE user_id = ? AND lemma = 'library'")
      .bind(reviewer.id)
      .first<{ suspended: number; reps: number }>();
    expect(card).toEqual({ suspended: 2, reps: 2 });
    expect((await queue()).cards.map((c: { lemma: string }) => c.lemma)).not.toContain('library');
  });

  it('the teacher sees review numbers in lesson prep', async () => {
    const p = await call('GET', `/admin/students/${reviewer.id}/prep?range=all`, undefined, { cookie: teacher });
    expect(p.body.review).toMatchObject({ answers: 3, days: 1, review_answers: 0 });
    expect(p.body.review.cards).toBe(2); // library left the review
    expect(p.body.review.struggling).toEqual([]); // no lapses yet (a lapse = forgetting a learned card)
  });

  it('deleting a student deletes their review data', async () => {
    await call('DELETE', `/admin/students/${reviewer.id}`, undefined, { cookie: teacher });
    const left = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM review_cards WHERE user_id = ?1) + (SELECT COUNT(*) FROM review_logs WHERE user_id = ?1)
            + (SELECT COUNT(*) FROM review_days WHERE user_id = ?1) AS n`,
    )
      .bind(reviewer.id)
      .first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});

describe('managing students', () => {
  it('a disabled student cannot sign in but keeps their data', async () => {
    await call('PATCH', `/admin/students/${studentA.id}`, { disabled: true }, { cookie: teacher });
    const r = await call('POST', '/auth/login', { username: studentA.username, password: 'shared-test-pw' }, { ip: '10.1.1.1' });
    expect(r.status).toBe(403);
    const impact = await call('GET', `/admin/students/${studentA.id}/impact`, undefined, { cookie: teacher });
    expect(impact.body.pins).toBe(1);
    await call('PATCH', `/admin/students/${studentA.id}`, { disabled: false }, { cookie: teacher });
    await login(studentA.username, 'shared-test-pw', '10.1.1.2');
  });

  it('a new username replaces the old one and keeps the data', async () => {
    const r = await call('POST', `/admin/students/${studentA.id}/new-username`, {}, { cookie: teacher });
    const fresh = r.body.username;
    expect(fresh).not.toBe(studentA.username);
    expect((await call('POST', '/auth/login', { username: studentA.username, password: 'shared-test-pw' }, { ip: '10.2.2.2' })).status).toBe(401);
    const s = await login(fresh, 'shared-test-pw', '10.2.2.3');
    expect((await call('GET', '/pins', undefined, { cookie: s })).body.pins).toHaveLength(1);
  });

  it('moving a student changes which texts they see', async () => {
    await call('POST', `/admin/students/${studentA2.id}/classes`, { class_id: classB, from_class_id: classA }, { cookie: teacher });
    const s = await login(studentA2.username, 'shared-test-pw', '10.3.3.3');
    const list = await call('GET', '/texts', undefined, { cookie: s });
    expect(list.body.texts.map((t: { id: number }) => t.id)).toEqual([textB]);
  });

  it('deleting a student removes their pins, comments and own readings', async () => {
    const b = await login(studentB.username, 'shared-test-pw', '10.5.5.5');
    const reading = (await call('POST', '/my-texts', { title: 'B reading', body: 'A short page.' }, { cookie: b })).body.id;
    await call('POST', `/texts/${reading}/pins`, { lemma: 'short', start: 2, end: 7 }, { cookie: b });
    const impact = await call('GET', `/admin/students/${studentB.id}/impact`, undefined, { cookie: teacher });
    expect(impact.body.readings).toBe(1);
    await call('DELETE', `/admin/students/${studentB.id}`, undefined, { cookie: teacher });
    const left = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM users WHERE id = ?1) + (SELECT COUNT(*) FROM text_owners WHERE user_id = ?1)
            + (SELECT COUNT(*) FROM texts WHERE id = ?2) + (SELECT COUNT(*) FROM pins WHERE text_id = ?2) AS n`,
    )
      .bind(studentB.id, reading)
      .first<{ n: number }>();
    expect(left!.n).toBe(0);
  });
});

describe('rate limiting', () => {
  it('locks an IP for 10 minutes after 10 failed logins', async () => {
    const ip = '10.66.66.66';
    for (let i = 0; i < 10; i++) {
      const r = await call('POST', '/auth/login', { username: 'nobody-here-22', password: 'wrong' }, { ip });
      expect(r.status).toBe(401);
    }
    const locked = await call('POST', '/auth/login', { username: 'teacher', password: 'instructor-test-pw' }, { ip });
    expect(locked.status).toBe(429);
    expect(locked.body.retryAfter).toBeGreaterThan(590);
    // other addresses are unaffected
    await login('teacher', 'instructor-test-pw', '10.66.66.67');
  });
});

describe('logout', () => {
  it('ends the session', async () => {
    const s = await login('teacher', 'instructor-test-pw', '10.7.7.7');
    await call('POST', '/auth/logout', {}, { cookie: s });
    expect((await call('GET', '/auth/me', undefined, { cookie: s })).status).toBe(401);
  });
});
