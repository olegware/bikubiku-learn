// The interface language of the student pages: Japanese (with small English
// labels) or all English. It can be switched on the login page, before we know
// who is logging in, so it lives on the device and in the student's settings:
// a choice made on the login page wins and is saved to the account; otherwise
// the account's own choice is used, so the next student on a shared computer
// gets their own language.
import { useEffect, useState } from 'preact/hooks';

export type Lang = 'ja' | 'en';

const KEY = 'bbl-lang';
const PICKED = 'bbl-lang-picked';
const listeners = new Set<(l: Lang) => void>();

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: the choice lasts until the page is closed */
  }
};

let current: Lang = read(KEY) === 'en' ? 'en' : 'ja';

export const lang = (): Lang => current;
export const english = (): boolean => current === 'en';

/** The text for the current language. */
export const tx = (ja: string, en: string): string => (current === 'en' ? en : ja);

export function applyLang(l: Lang): void {
  current = l;
  write(KEY, l);
  document.documentElement.lang = l;
  listeners.forEach((f) => f(l));
}

/** The student chose a language. It stays marked as chosen until their account has it. */
export function chooseLang(l: Lang): void {
  write(PICKED, '1');
  applyLang(l);
}

/** The account has the choice now. */
export function langSaved(): void {
  write(PICKED, null);
}

/** After login: which language to use, and whether it still has to be saved. */
export function langAfterLogin(saved: unknown): { lang: Lang; save: boolean } {
  if (read(PICKED) === '1') {
    if (saved === current) langSaved();
    return { lang: current, save: saved !== current };
  }
  return { lang: saved === 'en' ? 'en' : 'ja', save: false };
}

/** Logging out: the login page starts in Japanese again. */
export function forgetLang(): void {
  write(KEY, null);
  write(PICKED, null);
}

/** Re-render when the language changes. Used once, at the top of the app. */
export function useLang(): Lang {
  const [l, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => {
      listeners.delete(set);
    };
  }, []);
  return l;
}
