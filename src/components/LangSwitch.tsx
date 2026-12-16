import { chooseLang, lang, type Lang } from '../lang';
import { updateSettings } from '../settings';

const NAMES: Record<Lang, string> = { ja: '日本語', en: 'English' };

/** Both languages side by side: on the login page and in Settings. */
export function LangSwitch({ login = false }: { login?: boolean }) {
  const choose = (l: Lang) => {
    chooseLang(l);
    if (!login) updateSettings({ lang: l });
  };
  return (
    <div class="lang-switch" role="group" aria-label="言語 Language">
      {(['ja', 'en'] as const).map((l) => (
        <button key={l} type="button" lang={l} class={lang() === l ? 'on' : ''} aria-pressed={lang() === l} onClick={() => choose(l)}>
          <span>{NAMES[l]}</span>
        </button>
      ))}
    </div>
  );
}

/** One link to the other language, for the top bar. */
export function LangLink() {
  const other: Lang = lang() === 'ja' ? 'en' : 'ja';
  return (
    <button
      type="button"
      class="link-btn lang-link"
      lang={other}
      onClick={() => {
        chooseLang(other);
        updateSettings({ lang: other });
      }}
    >
      {NAMES[other]}
    </button>
  );
}
