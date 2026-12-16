import { useEffect, useState } from 'preact/hooks';
import { J, L } from './Bi';
import { t } from '../i18n';
import { FONT_SIZES, getSettings, onSettings, updateSettings, type Settings, type Theme } from '../settings';
import { tx } from '../lang';

/**
 * Reading-support options for students with learning differences (dyslexia,
 * ADHD, visual stress). Used on the Settings page and in the reader's
 * 読みやすさ panel; every change applies at once and is saved per student.
 */
export function ReadingSupport({ compact = false }: { compact?: boolean }) {
  const [s, setS] = useState<Settings>(getSettings());
  useEffect(() => onSettings(setS), []);
  const set = (patch: Partial<Settings>) => updateSettings(patch);

  return (
    <div class={`reading-support${compact ? ' compact' : ''}`}>
      {!compact && (
        <p class="muted">
          <J k="readingSupportHelp" />
        </p>
      )}
      {compact && (
        // in the reader's panel (on phones the A−/A+ buttons live only here)
        <div class="support-row">
          <span class="support-label">
            <L k="fontSize" />
          </span>
          <div class="seg">
            <button
              type="button"
              class="btn btn-small font-btn"
              aria-label={tx('文字を小さく', 'Smaller text')}
              title="Smaller text"
              disabled={s.fontSize <= 0}
              onClick={() => set({ fontSize: s.fontSize - 1 })}
            >
              A−
            </button>
            <button
              type="button"
              class="btn btn-small font-btn"
              aria-label={tx('文字を大きく', 'Larger text')}
              title="Larger text"
              disabled={s.fontSize >= FONT_SIZES.length - 1}
              onClick={() => set({ fontSize: s.fontSize + 1 })}
            >
              A+
            </button>
          </div>
        </div>
      )}
      <label class="check">
        <input type="checkbox" name="bionic" checked={s.bionic} onChange={(e) => set({ bionic: (e.target as HTMLInputElement).checked })} />
        <L k="bionic" />
      </label>
      <label class="check">
        <input
          type="checkbox"
          name="wideSpacing"
          checked={s.wideSpacing}
          onChange={(e) => set({ wideSpacing: (e.target as HTMLInputElement).checked })}
        />
        <L k="wideSpacing" />
      </label>
      <label class="check">
        <input type="checkbox" name="ruler" checked={s.ruler} onChange={(e) => set({ ruler: (e.target as HTMLInputElement).checked })} />
        <L k="ruler" />
      </label>

      <div class="support-row">
        <span class="support-label">
          <L k="readFont" />
        </span>
        <div class="seg" role="radiogroup" aria-label={t('readFont')}>
          {(['serif', 'sans'] as const).map((f) => (
            <label key={f} class={`seg-opt font-opt-${f}${s.readFont === f ? ' selected' : ''}`}>
              <input type="radio" name={`font-${compact ? 'c' : 'p'}`} checked={s.readFont === f} onChange={() => set({ readFont: f })} />
              <J k={f === 'serif' ? 'fontSerif' : 'fontSans'} />
            </label>
          ))}
        </div>
      </div>

      <div class="support-row">
        <span class="support-label">
          <L k="theme" />
        </span>
        <div class="seg" role="radiogroup" aria-label={t('theme')}>
          {(['light', 'cream', 'dark'] as Theme[]).map((t) => (
            <label key={t} class={`seg-opt${s.theme === t ? ' selected' : ''}`}>
              <input type="radio" name={`theme-${compact ? 'c' : 'p'}`} checked={s.theme === t} onChange={() => set({ theme: t })} />
              <J k={t === 'light' ? 'themeLight' : t === 'cream' ? 'themeCream' : 'themeDark'} />
            </label>
          ))}
        </div>
      </div>

      <div class="support-row">
        <span class="support-label">
          <L k="speechRate" />
        </span>
        <div class="seg" role="radiogroup" aria-label={t('speechRate')}>
          {(['normal', 'slow'] as const).map((r) => (
            <label key={r} class={`seg-opt${s.speechRate === r ? ' selected' : ''}`}>
              <input type="radio" name={`rate-${compact ? 'c' : 'p'}`} checked={s.speechRate === r} onChange={() => set({ speechRate: r })} />
              <J k={r === 'normal' ? 'speechNormal' : 'speechSlow'} />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
