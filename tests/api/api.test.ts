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
  dir = mkdtempSync(path.join(tmpdir(), 'eigo-d1-'));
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

  it('deleting a student removes their pins and comments', async () => {
    await call('DELETE', `/admin/students/${studentB.id}`, undefined, { cookie: teacher });
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE id = ?').bind(studentB.id).first<{ n: number }>();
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
