import { Hono } from 'hono';
import type { AppEnv } from './env';
import { ensureSchema, isLimitError } from './db';
import { loadSession } from './auth';
import { authRoutes } from './routes/auth';
import { studentRoutes } from './routes/student';
import { adminRoutes } from './routes/admin';
import { reviewRoutes } from './routes/review';
import { HttpError } from './util';

const app = new Hono<AppEnv>().basePath('/api');

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.code, message: err.message }, err.status);
  }
  if (isLimitError(err)) {
    return c.json(
      {
        error: 'db_limit',
        message:
          '今日はもう使えません。明日の朝9時からまた使えます。\nThe site has reached its limit for today. It will work again from 9:00 tomorrow morning.',
      },
      503,
    );
  }
  console.error(err);
  return c.json({ error: 'server_error', message: 'うまくいきませんでした。少し待ってから、もう一度試してください。\nSomething went wrong. Please try again in a moment.' }, 500);
});

app.notFound((c) => c.json({ error: 'not_found', message: 'Not found' }, 404));

// API responses are private and never cached.
app.use('*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
});

// Database schema (runs once per isolate).
app.use('*', async (c, next) => {
  if (!c.env.DB) {
    return c.json(
      { error: 'no_database', message: 'D1 database binding "DB" is missing. See README step 2.' },
      500,
    );
  }
  await ensureSchema(c.env.DB);
  await next();
});

// CSRF protection: state-changing requests must come from our own pages and carry JSON.
app.use('*', async (c, next) => {
  const method = c.req.method;
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const origin = c.req.header('Origin');
    const self = new URL(c.req.url).origin;
    if (!origin || origin !== self) {
      return c.json({ error: 'bad_origin', message: 'Request origin not allowed' }, 403);
    }
    if (method !== 'DELETE') {
      const type = c.req.header('Content-Type') || '';
      if (!type.toLowerCase().startsWith('application/json')) {
        return c.json({ error: 'bad_content_type', message: 'JSON body required' }, 415);
      }
    }
  }
  await next();
});

// Session check for everything except logging in.
app.use('*', async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (path === '/api/auth/login' || path === '/api/health') return next();
  const session = await loadSession(c);
  if (!session) {
    return c.json({ error: 'unauthorized', message: 'ログインしてください。\nPlease log in.' }, 401);
  }
  c.set('user', session.user);
  c.set('tokenHash', session.tokenHash);
  await next();
});

// Instructor-only area.
app.use('/admin/*', async (c, next) => {
  if (c.get('user').role !== 'instructor') {
    return c.json({ error: 'forbidden', message: 'Instructor only' }, 403);
  }
  await next();
});

app.get('/health', (c) => c.json({ ok: true }));
app.route('/auth', authRoutes);
app.route('/review', reviewRoutes);
app.route('/', studentRoutes);
app.route('/admin', adminRoutes);

export default app;
