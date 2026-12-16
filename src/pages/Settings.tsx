import { useEffect, useState } from 'preact/hooks';
import { J, L, Say } from '../components/Bi';
import { LangSwitch } from '../components/LangSwitch';
import { PageHead } from '../components/Status';
import { t } from '../i18n';
import { FONT_SIZES, getSettings, onSettings, REVIEW_MAX_CHOICES, REVIEW_NEW_CHOICES, updateSettings, type Settings as S } from '../settings';
import { canSpeak, speak } from '../reader/speech';
import { ReadingSupport } from '../components/ReadingSupport';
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
    <main class="settings">
      <PageHead pic="rabbit">
        <L k="settings" inline />
      </PageHead>
      <div class="page">
        <section class="setting">
          <h2>
            <L k="language" inline />
          </h2>
          <LangSwitch />
        </section>

        <section class="setting">
          <h2>
            <L k="fontSize" inline />
          </h2>
          <div class="seg" role="radiogroup" aria-label={t('fontSize')}>
            {FONT_SIZES.map((px, i) => (
              <label key={px} class={`seg-opt${s.fontSize === i ? ' selected' : ''}`}>
                <input type="radio" name="fs" checked={s.fontSize === i} onChange={() => set({ fontSize: i })} />
                <span style={{ fontSize: `${13 + i * 3}px` }}>A</span>
              </label>
            ))}
          </div>
          <h2>
            <L k="lineSpacing" inline />
          </h2>
          <div class="seg" role="radiogroup" aria-label={t('lineSpacing')}>
            {(['spacingNarrow', 'spacingNormal', 'spacingWide'] as const).map((k, i) => (
              <label key={k} class={`seg-opt${s.lineSpacing === i ? ' selected' : ''}`}>
                <input type="radio" name="ls" checked={s.lineSpacing === i} onChange={() => set({ lineSpacing: i })} />
                <J k={k} />
              </label>
            ))}
          </div>
          <p class="setting-sample" lang="en">
            The library was quiet and warm. Mika found a big book about animals.
          </p>
        </section>

        <section class="setting" id="reading-support">
          <h2>
            <L k="readingSupport" inline />
          </h2>
          <ReadingSupport />
        </section>

        <section class="setting">
          <h2>
            <L k="readerOptions" inline />
          </h2>
          <label class="check">
            <input type="checkbox" checked={s.hoverDefault} onChange={(e) => set({ hoverDefault: (e.target as HTMLInputElement).checked })} />
            <L k="hoverDefault" />
          </label>
          <label class="check">
            <input type="checkbox" checked={s.dottedUnderline} onChange={(e) => set({ dottedUnderline: (e.target as HTMLInputElement).checked })} />
            <L k="dottedUnderline" />
          </label>
          <h2>
            <L k="voice" inline />
          </h2>
          {canSpeak() ? (
            <div class="seg" role="radiogroup" aria-label={t('voice')}>
              {(['us', 'uk'] as const).map((v) => (
                <label key={v} class={`seg-opt${s.voice === v ? ' selected' : ''}`}>
                  <input type="radio" name="voice" checked={s.voice === v} onChange={() => set({ voice: v })} />
                  <J k={v === 'us' ? 'voiceUs' : 'voiceUk'} />
                </label>
              ))}
              <button type="button" class="link-btn" onClick={() => speak('Hello! Nice to meet you.')}>
                <J k="tryVoice" />
              </button>
            </div>
          ) : (
            <p class="muted">
              <Say ja="お使いのブラウザでは、英語の読み上げができません。" en="This browser cannot read English aloud." />
            </p>
          )}
        </section>

        <section class="setting">
          <h2>
            <L k="reviewNewPerDay" inline />
          </h2>
          <div class="seg" role="radiogroup" aria-label={t('reviewNewPerDay')}>
            {REVIEW_NEW_CHOICES.map((n) => (
              <label key={n} class={`seg-opt${s.reviewNew === n ? ' selected' : ''}`}>
                <input type="radio" name="review-new" checked={s.reviewNew === n} onChange={() => set({ reviewNew: n })} />
                {n}
              </label>
            ))}
          </div>
          <h2>
            <L k="reviewMaxPerDay" inline />
          </h2>
          <div class="seg" role="radiogroup" aria-label={t('reviewMaxPerDay')}>
            {REVIEW_MAX_CHOICES.map((n) => (
              <label key={n} class={`seg-opt${s.reviewMax === n ? ' selected' : ''}`}>
                <input type="radio" name="review-max" checked={s.reviewMax === n} onChange={() => set({ reviewMax: n })} />
                {n}
              </label>
            ))}
          </div>
        </section>

        <section class="setting setting-last">
          {s.tourDone && (
            <button type="button" class="link-btn" onClick={() => set({ tourDone: false })}>
              <J k="showTourAgain" />
            </button>
          )}
          {s.startHidden && (
            <button type="button" class="link-btn" onClick={() => set({ startHidden: false })}>
              <J k="showStartAgain" />
            </button>
          )}
          <div>
            <h2>
              <L k="username" inline />
            </h2>
            <p class="mono">{me?.username}</p>
          </div>
          <button type="button" class="btn" onClick={() => logout()}>
            <J k="logout" />
          </button>
        </section>

        <p class={`saved-note${saved ? ' visible' : ''}`} role="status" aria-live="polite" lang="ja">
          {saved ? t('savedSettings') : ''}
        </p>
      </div>
    </main>
  );
}
