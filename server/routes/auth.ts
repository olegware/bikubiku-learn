import { Hono } from 'hono';
import type { AppEnv } from '../env';
import {
  checkCredentials,
  clearFailures,
  clientIp,
  endSession,
  loginBlockedFor,
  recordFailure,
  startSession,
} from '../auth';
import { readJson, str } from '../util';

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/login', async (c) => {
  const body = await readJson(c);
  const username = str(body.username, 'username', { max: 100, optional: true });
  const password = str(body.password, 'password', { max: 200, optional: true });
  const ip = clientIp(c);

  const wait = await loginBlockedFor(c, ip);
  if (wait > 0) {
    return c.json(
      {
        error: 'rate_limited',
        retryAfter: wait,
        message: `何回もまちがえたので、${Math.ceil(wait / 60)}分待ってからもう一度試してください。\nToo many wrong passwords. Please try again in ${Math.ceil(wait / 60)} minutes.`,
      },
      429,
    );
  }

  const result = await checkCredentials(c.env, c.env.DB, username, password);
  if (!result.ok) {
    if (result.reason === 'not_configured') {
      return c.json(
        { error: 'not_configured', message: 'INSTRUCTOR_PASSWORD is not set on the server. See README step 3.' },
        503,
      );
    }
    await recordFailure(c, ip);
    if (result.reason === 'disabled') {
      return c.json(
        {
          error: 'disabled',
          message: 'このユーザー名は今は使えません。先生に聞いてください。\nThis username has been switched off. Please ask your teacher.',
        },
        403,
      );
    }
    return c.json(
      {
        error: 'bad_credentials',
        message: 'ユーザー名かパスワードが違います。\nWrong username or password.',
      },
      401,
    );
  }

  await clearFailures(c, ip);
  await startSession(c, result.userId);
  const user = await c.env.DB.prepare('SELECT id, username, display_name, role FROM users WHERE id = ?')
    .bind(result.userId)
    .first();
  return c.json({ user });
});

authRoutes.post('/logout', async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const user = c.get('user');
  const settings = await c.env.DB.prepare('SELECT settings_json FROM user_settings WHERE user_id = ?')
    .bind(user.id)
    .first<{ settings_json: string }>();
  return c.json({
    user: { id: user.id, username: user.username, display_name: user.display_name, role: user.role },
    settings: settings ? JSON.parse(settings.settings_json) : {},
  });
});
