import { useState } from 'preact/hooks';
import { post, ApiError } from '../api';
import { L } from '../components/Bi';
import { Icon } from '../components/Icon';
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
      <div class="login-card">
        <h1 class="login-brand">
          <span class="brand-mark" aria-hidden="true">
            Bb
          </span>
          Biku Biku Learn
        </h1>
        <p class="login-tagline">
          <span lang="ja">英語の文章を、日本語の辞書つきで読もう。</span>
          <span class="en">Read English with a Japanese dictionary.</span>
        </p>
        <form onSubmit={submit} class="form">
          <label class="field">
            <L k="username" />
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
            <L k="password" />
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
          <button class="btn btn-primary btn-block" type="submit" disabled={busy}>
            <L k="loginButton" inline />
          </button>
        </form>
        <p class="login-hint">
          <span lang="ja">ユーザー名とパスワードは先生からもらった紙に書いてあります。</span>
          <span class="en">Your username and password are on the slip from your teacher.</span>
        </p>
      </div>
      <ul class="login-features" lang="ja">
        <li>
          <Icon name="read" size={18} />
          <span>
            辞書つきで読む <span class="en">Read with a dictionary</span>
          </span>
        </li>
        <li>
          <Icon name="review" size={18} />
          <span>
            単語を保存して復習 <span class="en">Save and review words</span>
          </span>
        </li>
        <li>
          <Icon name="comments" size={18} />
          <span>
            先生に質問 <span class="en">Ask your teacher</span>
          </span>
        </li>
      </ul>
      <p class="login-footer">
        <a href="/credits">クレジット / Credits</a>
      </p>
    </main>
  );
}
