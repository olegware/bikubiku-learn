import { api } from './api';
import { lang, langSaved, type Lang } from './lang';

export type Theme = 'light' | 'cream' | 'dark';

export interface Settings {
  /** Interface language, when the student has chosen one (see lang.ts). */
  lang?: Lang;
  fontSize: number; // 0..4
  lineSpacing: number; // 0..2
  theme: Theme;
  voice: 'us' | 'uk';
  hoverDefault: boolean;
  dottedUnderline: boolean;
  tourDone: boolean;
  /** The student closed the "getting started" checklist on Home. */
  startHidden: boolean;
  /** Review: new words per day (the server reads this too). */
  reviewNew: number;
  /** Review: most review cards per day. */
  reviewMax: number;
  // ---- reading support (learning differences; see SPEC.md) ----
  /** Bold the first part of each word ("bionic reading"). A preference: no measured speed/comprehension gain. */
  bionic: boolean;
  /** Reading font: the default serif, or a clean sans-serif. */
  readFont: 'serif' | 'sans';
  /** Wider letter and word spacing (fewer reading errors for dyslexic readers: Zorzi et al. 2012). */
  wideSpacing: boolean;
  /** A band that follows the line being read. */
  ruler: boolean;
  /** Read-aloud speed. */
  speechRate: 'normal' | 'slow';
}

export const DEFAULT_SETTINGS: Settings = {
  fontSize: 1,
  lineSpacing: 1,
  theme: 'light',
  voice: 'us',
  hoverDefault: true,
  dottedUnderline: true,
  tourDone: false,
  startHidden: false,
  reviewNew: 10,
  reviewMax: 100,
  bionic: false,
  readFont: 'serif',
  wideSpacing: false,
  ruler: false,
  speechRate: 'normal',
};

export const REVIEW_NEW_CHOICES = [5, 10, 20, 30];
export const REVIEW_MAX_CHOICES = [50, 100, 200];

export const FONT_SIZES = [16, 19, 22, 26, 30];
export const LINE_SPACINGS = [1.55, 1.8, 2.1];

let current: Settings = { ...DEFAULT_SETTINGS };
const listeners = new Set<(s: Settings) => void>();
let saveTimer: number | undefined;
let unsaved = false;

export function getSettings(): Settings {
  return current;
}

export function loadSettings(raw: Partial<Settings> | undefined): Settings {
  current = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  current.fontSize = clamp(current.fontSize, 0, FONT_SIZES.length - 1);
  current.lineSpacing = clamp(current.lineSpacing, 0, LINE_SPACINGS.length - 1);
  applySettings(current);
  return current;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...current, ...patch };
  applySettings(current);
  listeners.forEach((l) => l(current));
  unsaved = true;
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveSettings, 400);
  return current;
}

/** Save what has changed now: after a short pause, when leaving the page, and before logging out. */
export async function saveSettings(): Promise<void> {
  clearTimeout(saveTimer);
  if (!unsaved) return;
  unsaved = false;
  const sent = current;
  try {
    await api('PUT', '/me/settings', { settings: sent }, { keepalive: true });
    if (sent.lang === lang()) langSaved();
  } catch {
    /* settings are not critical; the next change sends them again */
  }
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => void saveSettings());

export function onSettings(l: (s: Settings) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = s.theme === 'dark' || s.theme === 'cream' ? s.theme : 'light';
  root.dataset.font = s.readFont === 'sans' ? 'sans' : 'serif';
  root.classList.toggle('wide-spacing', !!s.wideSpacing);
  root.style.setProperty('--reader-size', `${FONT_SIZES[s.fontSize]}px`);
  root.style.setProperty('--reader-leading', String(LINE_SPACINGS[s.lineSpacing]));
}

function clamp(n: unknown, lo: number, hi: number): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo;
}
