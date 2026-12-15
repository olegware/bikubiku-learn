// Word levels and what they correspond to. Sources (checked 2026-12-06,
// see docs/plan-review-and-levels.md):
// - word levels: CEFR-J Wordlist 1.5 (A1–B2, Tono) and Octanove C1/C2;
// - 英検: MEXT 各資格・検定試験とCEFRとの対照表 (平成30年3月) — A1 3級, A2 準2級,
//   B1 2級, B2 準1級, C1 1級. This matches *learners'* levels to grades, so a word
//   is labelled "英検2級相当", never "an 英検2級 word". 準2級プラス (2025) is not
//   in the official table and is not used. C2 has no 英検 grade in the table;
// - 共通テスト: 大学入試センター sets texts and vocabulary at CEFR A1–B1.

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const EIKEN: Partial<Record<Level, string>> = {
  A1: '3級',
  A2: '準2級',
  B1: '2級',
  B2: '準1級',
  C1: '1級',
};

/** "A1" … "C2" from a stored level string (CEFR-J levels may come as "A1", "b2", …). */
export function levelOf(raw: string | null | undefined): Level | null {
  const l = (raw ?? '').slice(0, 2).toUpperCase();
  return (LEVELS as readonly string[]).includes(l) ? (l as Level) : null;
}

/** "英検2級相当" (or '' for C2 and unknown levels). */
export function eikenLabel(raw: string | null | undefined): string {
  const l = levelOf(raw);
  const g = l ? EIKEN[l] : undefined;
  return g ? `英検${g}相当` : '';
}

/** Tooltip for a level badge. */
export function levelTitle(raw: string | null | undefined): string {
  const l = levelOf(raw);
  if (!l) return '';
  const g = eikenLabel(l);
  return `CEFR-J ${l}${g ? ` ・${g}（文部科学省の対照表）` : ''}${l === 'A1' || l === 'A2' || l === 'B1' ? ' ・共通テストの範囲（A1〜B1）' : ''}`;
}
