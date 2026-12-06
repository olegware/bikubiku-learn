import { put } from './api';

export interface Settings {
  fontSize: number; // 0..3
  lineSpacing: number; // 0..2
  theme: 'light' | 'dark';
  voice: 'us' | 'uk';
  hoverDefault: boolean;
  dottedUnderline: boolean;
  tourDone: boolean;
  /** Review: new words per day (the server reads this too). */
  reviewNew: number;
  /** Review: most review cards per day. */
  reviewMax: number;
}

export const DEFAULT_SETTINGS: Settings = {
  fontSize: 1,
  lineSpacing: 1,
  theme: 'light',
  voice: 'us',
  hoverDefault: true,
  dottedUnderline: true,
  tourDone: false,
  reviewNew: 10,
  reviewMax: 100,
};

export const REVIEW_NEW_CHOICES = [5, 10, 20, 30];
export const REVIEW_MAX_CHOICES = [50, 100, 200];

export const FONT_SIZES = [16, 19, 22, 26];
export const LINE_SPACINGS = [1.55, 1.8, 2.1];

let current: Settings = { ...DEFAULT_SETTINGS };
const listeners = new Set<(s: Settings) => void>();
let saveTimer: number | undefined;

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
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    put('/me/settings', { settings: current }).catch(() => {
      /* settings are not critical; next change retries */
    });
  }, 400);
  return current;
}

export function onSettings(l: (s: Settings) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.style.setProperty('--reader-size', `${FONT_SIZES[s.fontSize]}px`);
  root.style.setProperty('--reader-leading', String(LINE_SPACINGS[s.lineSpacing]));
}

function clamp(n: unknown, lo: number, hi: number): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo;
}
