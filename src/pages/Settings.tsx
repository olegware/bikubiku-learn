import { useEffect, useState } from 'preact/hooks';
import { L } from '../components/Bi';
import { FONT_SIZES, getSettings, onSettings, REVIEW_MAX_CHOICES, REVIEW_NEW_CHOICES, updateSettings, type Settings as S } from '../settings';
import { canSpeak, speak } from '../reader/speech';
import { useSession } from '../session';

export function Settings() {
  const [s, setS] = useState<S>(getSettings());
  const [saved, setSaved] = useState(false);
  const { logout, me } = useSession();
  useEffect(() => onSettings(setS), []);

  const set = (patch: Partial<S>) => {
    updateSettings(patch);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  return (
    <main class="page settings">
      <h1 class="page-title">
        <L k="settings" />
      </h1>

      <section class="setting">
        <h2>
          <L k="fontSize" />
        </h2>
        <div class="seg" role="radiogroup">
          {FONT_SIZES.map((px, i) => (
            <label key={px} class={`seg-opt${s.fontSize === i ? ' selected' : ''}`}>
              <input type="radio" name="fs" checked={s.fontSize === i} onChange={() => set({ fontSize: i })} />
              <span style={{ fontSize: `${12 + i * 3}px` }}>A</span>
            </label>
          ))}
        </div>
      </section>

      <section class="setting">
        <h2>
          <L k="lineSpacing" />
        </h2>
        <div class="seg" role="radiogroup">
          {(['spacingNarrow', 'spacingNormal', 'spacingWide'] as const).map((k, i) => (
            <label key={k} class={`seg-opt${s.lineSpacing === i ? ' selected' : ''}`}>
              <input type="radio" name="ls" checked={s.lineSpacing === i} onChange={() => set({ lineSpacing: i })} />
              <L k={k} />
            </label>
          ))}
        </div>
      </section>

      <p class="setting-sample" lang="en">
        The library was quiet and warm. Mika found a big book about animals.
      </p>

      <section class="setting">
        <h2>
          <L k="theme" />
        </h2>
        <div class="seg" role="radiogroup">
          {(['light', 'dark'] as const).map((t) => (
            <label key={t} class={`seg-opt${s.theme === t ? ' selected' : ''}`}>
              <input type="radio" name="theme" checked={s.theme === t} onChange={() => set({ theme: t })} />
              <L k={t === 'light' ? 'themeLight' : 'themeDark'} />
            </label>
          ))}
        </div>
      </section>

      <section class="setting">
        <h2>
          <L k="voice" />
        </h2>
        <div class="seg" role="radiogroup">
          {(['us', 'uk'] as const).map((v) => (
            <label key={v} class={`seg-opt${s.voice === v ? ' selected' : ''}`}>
              <input type="radio" name="voice" checked={s.voice === v} onChange={() => set({ voice: v })} />
              <L k={v === 'us' ? 'voiceUs' : 'voiceUk'} />
            </label>
          ))}
          {canSpeak() && (
            <button type="button" class="btn btn-small" onClick={() => speak('Hello! Nice to meet you.')}>
              <span lang="ja">試しに聞く</span> <span class="en">Try</span>
            </button>
          )}
        </div>
        {!canSpeak() && <p class="muted small">このブラウザは音声読み上げに対応していません。 / This browser cannot speak.</p>}
      </section>

      <section class="setting">
        <h2>
          <L k="reviewNewPerDay" />
        </h2>
        <div class="seg" role="radiogroup">
          {REVIEW_NEW_CHOICES.map((n) => (
            <label key={n} class={`seg-opt${s.reviewNew === n ? ' selected' : ''}`}>
              <input type="radio" name="review-new" checked={s.reviewNew === n} onChange={() => set({ reviewNew: n })} />
              {n}
            </label>
          ))}
        </div>
        <h2>
          <L k="reviewMaxPerDay" />
        </h2>
        <div class="seg" role="radiogroup">
          {REVIEW_MAX_CHOICES.map((n) => (
            <label key={n} class={`seg-opt${s.reviewMax === n ? ' selected' : ''}`}>
              <input type="radio" name="review-max" checked={s.reviewMax === n} onChange={() => set({ reviewMax: n })} />
              {n}
            </label>
          ))}
        </div>
        <p class="muted small">
          <L k="reviewHow" />
        </p>
      </section>

      <section class="setting">
        <label class="check">
          <input type="checkbox" checked={s.hoverDefault} onChange={(e) => set({ hoverDefault: (e.target as HTMLInputElement).checked })} />
          <L k="hoverDefault" />
        </label>
        <label class="check">
          <input type="checkbox" checked={s.dottedUnderline} onChange={(e) => set({ dottedUnderline: (e.target as HTMLInputElement).checked })} />
          <L k="dottedUnderline" />
        </label>
      </section>

      <section class="setting btn-group">
        <button type="button" class="btn" onClick={() => set({ tourDone: false })} disabled={!s.tourDone}>
          <L k="showTourAgain" />
        </button>
        <button type="button" class="btn" onClick={() => logout()}>
          <L k="logout" inline />
        </button>
        <span class="muted small">{me?.username}</span>
      </section>

      <p class={`saved-note${saved ? ' visible' : ''}`} role="status" aria-live="polite">
        {saved ? '保存しました / Saved' : ''}
      </p>
    </main>
  );
}
