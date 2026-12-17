import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { AppEnv, Env, SessionUser } from './env';
import { DEFAULT_SHARED_PASSWORD } from './env';
import { normalizeUsername } from './usernames';

export const SESSION_COOKIE = 'el_session';
export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
export const RATE_WINDOW_MS = 10 * 60 * 1000;

const enc = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compare two secrets without leaking where they differ. */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0 && a.length === b.length;
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function clientIp(c: Context<AppEnv>): string {
  return c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For')?.split(',')[0].trim() || 'local';
}

export function instructorUsername(env: Env): string | null {
  const u = env.INSTRUCTOR_USERNAME ? normalizeUsername(env.INSTRUCTOR_USERNAME) : '';
  return u || null;
}

/** Load the signed-in user from the session cookie, or null. */
export async function loadSession(c: Context<AppEnv>): Promise<{ user: SessionUser; tokenHash: string } | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token || token.length > 200) return null;
  const tokenHash = await sha256Hex(token);
  const row = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.display_name, u.role, u.disabled
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, Date.now())
    .first<SessionUser>();
  if (!row || row.disabled) return null;
  if (row.role === 'instructor') {
    // If the teacher changed INSTRUCTOR_USERNAME, old instructor sessions stop working.
    if (row.username !== instructorUsername(c.env)) return null;
  }
  return { user: row, tokenHash };
}

export async function startSession(c: Context<AppEnv>, userId: number): Promise<void> {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(
      tokenHash,
      userId,
      now + SESSION_MS,
    ),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, now),
    c.env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, userId),
  ]);
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MS / 1000,
  });
}

export async function endSession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true, httpOnly: true, sameSite: 'Lax' });
}

// ---------- rate limiting ----------

function maxFailures(env: Env): number {
  const n = Number(env.LOGIN_MAX_FAILURES);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 10;
}

/** Returns the number of seconds the client must still wait, or 0. */
export async function loginBlockedFor(c: Context<AppEnv>, ip: string): Promise<number> {
  const row = await c.env.DB.prepare('SELECT window_start, count FROM login_attempts WHERE ip = ?')
    .bind(ip)
    .first<{ window_start: number; count: number }>();
  if (!row) return 0;
  const age = Date.now() - row.window_start;
  if (row.count >= maxFailures(c.env) && age < RATE_WINDOW_MS) {
    return Math.ceil((RATE_WINDOW_MS - age) / 1000);
  }
  return 0;
}

export async function recordFailure(c: Context<AppEnv>, ip: string): Promise<void> {
  const now = Date.now();
  const max = maxFailures(c.env);
  // New window if the old one expired; when the limit is reached the window
  // restarts so the wait is a full 10 minutes from the last failure.
  await c.env.DB.prepare(
    `INSERT INTO login_attempts (ip, window_start, count) VALUES (?1, ?2, 1)
     ON CONFLICT (ip) DO UPDATE SET
       count = CASE WHEN ?2 - window_start >= ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE
         WHEN ?2 - window_start >= ?3 THEN ?2
         WHEN count + 1 >= ?4 THEN ?2
         ELSE window_start END`,
  )
    .bind(ip, now, RATE_WINDOW_MS, max)
    .run();
}

export async function clearFailures(c: Context<AppEnv>, ip: string): Promise<void> {
  // forget this address, and any address whose window ended more than a day ago
  await c.env.DB.prepare('DELETE FROM login_attempts WHERE ip = ? OR window_start < ?')
    .bind(ip, Date.now() - 24 * 60 * 60 * 1000)
    .run();
}

// ---------- password check ----------

function b64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/**
 * A student's own password, stored as "pbkdf2:<iterations>:<salt b64>:<hash b64>".
 * 10,000 rounds take about 4 ms; Cloudflare's free plan allows 10 ms of work per
 * request. The number is stored with the hash, so it can be raised later.
 */
export async function hashPassword(password: string, iterations = 10_000): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return `pbkdf2:${iterations}:${b64(salt)}:${b64(await pbkdf2(password, salt, iterations))}`;
}

export async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  const [kind, iter, saltB64, hashB64] = stored.split(':');
  if (kind !== 'pbkdf2' || !iter || !saltB64 || !hashB64) return false;
  const salt = Uint8Array.from(atob(saltB64), (ch) => ch.charCodeAt(0));
  const got = b64(await pbkdf2(password, salt, Number(iter)));
  return safeEqual(got, hashB64);
}

export type LoginResult =
  | { ok: true; userId: number }
  | { ok: false; reason: 'bad_credentials' | 'disabled' | 'not_configured' };

export async function checkCredentials(env: Env, db: D1Database, rawUser: string, password: string): Promise<LoginResult> {
  const username = normalizeUsername(rawUser);
  if (!username || !password) return { ok: false, reason: 'bad_credentials' };

  const instructor = instructorUsername(env);
  if (instructor && username === instructor) {
    // The instructor account only ever accepts INSTRUCTOR_PASSWORD.
    if (!env.INSTRUCTOR_PASSWORD) return { ok: false, reason: 'not_configured' };
    if (!(await safeEqual(password, env.INSTRUCTOR_PASSWORD))) return { ok: false, reason: 'bad_credentials' };
    let row = await db
      .prepare("SELECT id FROM users WHERE username = ? AND role = 'instructor'")
      .bind(username)
      .first<{ id: number }>();
    if (!row) {
      row = await db
        .prepare(
          "INSERT INTO users (username, display_name, role, created_at) VALUES (?, 'Instructor', 'instructor', ?) RETURNING id",
        )
        .bind(username, Date.now())
        .first<{ id: number }>();
    }
    return row ? { ok: true, userId: row.id } : { ok: false, reason: 'bad_credentials' };
  }

  const user = await db
    .prepare("SELECT id, password_hash, disabled FROM users WHERE username = ? AND role = 'student'")
    .bind(username)
    .first<{ id: number; password_hash: string | null; disabled: number }>();
  if (!user) return { ok: false, reason: 'bad_credentials' };
  let good: boolean;
  if (user.password_hash) {
    // the teacher gave this student their own password: the shared one no longer works for them
    good = await verifyPasswordHash(password, user.password_hash);
  } else {
    good = await safeEqual(password, env.SHARED_PASSWORD || DEFAULT_SHARED_PASSWORD);
  }
  if (!good) return { ok: false, reason: 'bad_credentials' };
  if (user.disabled) return { ok: false, reason: 'disabled' };
  return { ok: true, userId: user.id };
}
