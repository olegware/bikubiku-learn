// Splits plain text into word and non-word tokens, keeping character offsets.
// Words keep inner apostrophes and hyphens: don't, well-known, o'clock.

export interface Token {
  start: number;
  end: number;
  text: string;
  word: boolean;
}

const LETTER = "A-Za-z0-9\\u00C0-\\u024F";
const WORD_RE = new RegExp(`[${LETTER}]+(?:['\\u2019\\-][${LETTER}]+)*`, 'g');

export function tokenize(plain: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  WORD_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = WORD_RE.exec(plain))) {
    if (m.index > last) tokens.push({ start: last, end: m.index, text: plain.slice(last, m.index), word: false });
    tokens.push({ start: m.index, end: m.index + m[0].length, text: m[0], word: true });
    last = m.index + m[0].length;
  }
  if (last < plain.length) tokens.push({ start: last, end: plain.length, text: plain.slice(last), word: false });
  return tokens;
}

/** Lowercase and use a straight apostrophe. */
export function normalizeWord(w: string): string {
  return w.replace(/’/g, "'").toLowerCase();
}

export function isNumberLike(w: string): boolean {
  return /^[0-9][0-9.,:'-]*(st|nd|rd|th|s|am|pm)?$/i.test(w) || !/[A-Za-zÀ-ɏ]/.test(w);
}

/** Index of the token containing a character offset (binary search). */
export function tokenAt(tokens: Token[], offset: number): number {
  let lo = 0;
  let hi = tokens.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = tokens[mid];
    if (offset < t.start) hi = mid - 1;
    else if (offset >= t.end) lo = mid + 1;
    else return mid;
  }
  return -1;
}
