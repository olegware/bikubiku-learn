import { useState } from 'preact/hooks';
import { post, ApiError } from '../api';
import { J, jp, L } from '../components/Bi';
import { Wordmark } from '../components/Nav';
import { Pic } from '../components/Pic';
import { Bubble } from '../components/Status';
import { T } from '../i18n';
import type { Me } from '../session';

export function Login({ query }: { query: URLSearchParams }) {
  const [username, setUsername] = useState(query.get('u') ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await post<{ user: Me }>('/auth/login', { username: username.trim(), password });
      const next = query.get('next');
      const target = next && next.startsWith('/') && !next.startsWith('//') ? next : res.user.role === 'instructor' ? '/admin' : '/';
      location.replace(target); // full load so settings and data belong to this account
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
      setBusy(false);
    }
  }

  // the hamster is scared of English until someone is about to come in
  const ready = !!username.trim() && !!password;
  const ham = error
    ? ({ pic: 'hamster-trouble', says: 'あれ、ちがうみたい…' } as const)
    : ready
      ? ({ pic: 'hamster-happy', says: 'いっしょに読もう！' } as const)
      : ({ pic: 'hamster-scared', says: '英語、こわい…' } as const);

  return (
    <main class="login-page">
      <div class="login-in">
        <div class="login-hello">
          <h1>
            <Wordmark />
          </h1>
          <p class="login-catch" lang="ja">
            {jp(T.loginCatch.ja)}
          </p>
          <p class="login-lead" lang="ja">
            {jp(T.loginLead.ja)}
          </p>
          <p class="en">
            {T.loginCatch.en} {T.loginLead.en}
          </p>
        </div>
        <form onSubmit={submit} class="login-form form">
          <label class="field">
            <L k="username" inline />
            <input
              name="username"
              autocomplete="username"
              autocapitalize="none"
              autocorrect="off"
              spellcheck={false}
              value={username}
              onInput={(e) => setUsername((e.target as HTMLInputElement).value)}
              required
              autofocus={!username}
            />
          </label>
          <label class="field">
            <L k="password" inline />
            <input
              name="password"
              type="password"
              autocomplete="current-password"
              value={password}
              onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
              required
              autofocus={!!username}
            />
          </label>
          {error && (
            <p class="form-error" role="alert">
              {error}
            </p>
          )}
          <button class="btn btn-primary btn-large btn-block" type="submit" disabled={busy}>
            <J k="loginButton" />
          </button>
          <p class="login-hint">
            <L k="loginHint" />
          </p>
        </form>
      </div>
      <div class="classroom">
        <div class="classroom-in">
          <div class="classroom-row">
            <div class="classroom-ham">
              <Bubble ja={ham.says} side="bottom" />
              <Pic name={ham.pic} h={170} />
            </div>
            <Pic name="cat" h={176} class="mate mate-1" />
            <Pic name="bear" h={176} class="mate mate-2" />
            <Pic name="rabbit" h={196} class="mate mate-3" />
            <Pic name="dog" h={176} class="mate mate-4" />
          </div>
        </div>
        <p class="classroom-foot">
          <a href="/credits" lang="ja">
            このサイトについて
          </a>
        </p>
      </div>
    </main>
  );
}
