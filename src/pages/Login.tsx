import { useState } from 'preact/hooks';
import { post, ApiError } from '../api';
import { J, L } from '../components/Bi';
import { Wordmark } from '../components/Nav';
import { Pic } from '../components/Pic';
import { Headline } from '../components/Headline';
import { LangSwitch } from '../components/LangSwitch';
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

  return (
    <main class="login-page">
      <header class="login-top">
        <h1>
          <Wordmark />
        </h1>
        <LangSwitch login />
      </header>
      <div class="login-in">
        <div class="login-hello">
          <Headline />
          <p class="login-lead">
            <L k="loginLead" />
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
            <Pic name="cat" h={176} class="mate mate-1" />
            <Pic name="bear" h={176} class="mate mate-2" />
            <Pic name="rabbit" h={196} class="mate mate-3" />
            <Pic name="dog" h={176} class="mate mate-4" />
          </div>
        </div>
        <p class="classroom-foot">
          <a href="/credits">
            <J k="about" />
          </a>
        </p>
      </div>
    </main>
  );
}
