// Anchoring of pins and comments (W3C Web Annotation TextQuote + TextPosition).
// We store character offsets into the plain text plus the quoted text and
// 32 characters of context on each side. When the teacher edits a text, the
// quote is searched for near its old place using that context.

export const CONTEXT_CHARS = 32;

export interface Anchor {
  start: number;
  end: number;
  quote: string;
  prefix: string;
  suffix: string;
}

export function makeAnchor(plain: string, start: number, end: number): Anchor {
  return {
    start,
    end,
    quote: plain.slice(start, end),
    prefix: plain.slice(Math.max(0, start - CONTEXT_CHARS), start),
    suffix: plain.slice(end, end + CONTEXT_CHARS),
  };
}

/** Characters shared at the end of a and the end of b. */
function commonTail(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}

/** Characters shared at the start of a and the start of b. */
function commonHead(a: string, b: string): number {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

export interface Reanchored {
  start: number;
  end: number;
  prefix: string;
  suffix: string;
}

/**
 * Find where an annotation belongs in a new version of the text.
 * `hint` is where we expect it to be now (defaults to the old start).
 * Returns null when the quoted text cannot be found with enough confidence
 * (the annotation is then shown as detached; it is never deleted).
 */
export function reanchor(old: Anchor, plain: string, hint = old.start): Reanchored | null {
  const { quote } = old;
  if (!quote) return null;

  // Fast path: still in the expected place with the same context.
  for (const at of hint === old.start ? [old.start] : [hint, old.start]) {
    if (plain.slice(at, at + quote.length) === quote) {
      const here = makeAnchor(plain, at, at + quote.length);
      if (here.prefix === old.prefix && here.suffix === old.suffix) {
        return { start: at, end: here.end, prefix: here.prefix, suffix: here.suffix };
      }
    }
  }

  const hits = findHits(plain, quote, hint);
  if (hits.length === 0) return null;

  let best = -1;
  let bestScore = -Infinity;
  let bestCtx = 0;
  let bestDist = Infinity;
  for (const at of hits) {
    const pre = plain.slice(Math.max(0, at - CONTEXT_CHARS), at);
    const suf = plain.slice(at + quote.length, at + quote.length + CONTEXT_CHARS);
    const ctx = commonTail(old.prefix, pre) + commonHead(old.suffix, suf);
    const dist = Math.abs(at - hint);
    const score = ctx * 10 - Math.min(dist / 20, 300);
    if (score > bestScore) {
      bestScore = score;
      best = at;
      bestCtx = ctx;
      bestDist = dist;
    }
  }

  const unique = hits.length === 1 && plain.indexOf(quote, hits[0] + 1) < 0 && plain.indexOf(quote) === hits[0];
  const confident = bestCtx >= 10 || (bestCtx >= 4 && bestDist <= 500) || (quote.length >= 15 && unique);
  if (!confident) return null;
  const a = makeAnchor(plain, best, best + quote.length);
  return { start: a.start, end: a.end, prefix: a.prefix, suffix: a.suffix };
}

/** Occurrences of quote, nearest to the hint first; a bounded amount of work. */
function findHits(plain: string, quote: string, hint: number): number[] {
  const WINDOW = 3000;
  const hits: number[] = [];
  let from = Math.max(0, hint - WINDOW);
  const stop = hint + WINDOW;
  while (hits.length < 300) {
    const at = plain.indexOf(quote, from);
    if (at < 0 || at > stop) break;
    hits.push(at);
    from = at + 1;
  }
  if (hits.length > 0) return hits;
  from = 0;
  while (hits.length < 300) {
    const at = plain.indexOf(quote, from);
    if (at < 0) break;
    hits.push(at);
    from = at + 1;
  }
  return hits;
}

export interface StoredAnnotation extends Anchor {
  id: number;
  detached: number;
}

export interface ReanchorUpdate {
  id: number;
  start: number;
  end: number;
  prefix: string;
  suffix: string;
  detached: 0 | 1;
}

/**
 * Re-anchor every annotation of a text after an edit. Annotations outside the
 * edited region are simply shifted; only ones inside it need a search.
 */
export function reanchorAll(
  items: StoredAnnotation[],
  oldPlain: string,
  newPlain: string,
): { updates: ReanchorUpdate[]; kept: number; moved: number; detached: number } {
  let head = 0;
  const maxHead = Math.min(oldPlain.length, newPlain.length);
  while (head < maxHead && oldPlain[head] === newPlain[head]) head++;
  let tail = 0;
  const maxTail = Math.min(oldPlain.length, newPlain.length) - head;
  while (
    tail < maxTail &&
    oldPlain[oldPlain.length - 1 - tail] === newPlain[newPlain.length - 1 - tail]
  ) {
    tail++;
  }
  const oldChangeEnd = oldPlain.length - tail;
  const delta = newPlain.length - oldPlain.length;

  const updates: ReanchorUpdate[] = [];
  let kept = 0;
  let moved = 0;
  let detached = 0;
  for (const item of items) {
    let hint = item.start;
    if (item.start >= oldChangeEnd) hint = item.start + delta;
    else if (item.end > head) {
      // inside the edited region: guess proportionally
      const oldLen = Math.max(1, oldChangeEnd - head);
      const newLen = Math.max(0, newPlain.length - tail - head);
      hint = head + Math.round(((item.start - head) / oldLen) * newLen);
    }
    const r = reanchor(item, newPlain, hint);
    if (!r) {
      detached++;
      updates.push({ id: item.id, start: item.start, end: item.end, prefix: item.prefix, suffix: item.suffix, detached: 1 });
      continue;
    }
    if (r.start === item.start && !item.detached) kept++;
    else moved++;
    updates.push({ id: item.id, start: r.start, end: r.end, prefix: r.prefix, suffix: r.suffix, detached: 0 });
  }
  return { updates, kept, moved, detached };
}

/** Extend a range outwards to the sentence that contains it (for "My words"). */
export function sentenceAround(plain: string, start: number, end: number, max = 300): string {
  let s = start;
  while (s > 0 && start - s < max) {
    const ch = plain[s - 1];
    if (ch === '\n') break;
    if ((ch === ' ' || ch === '"' || ch === '”') && /[.!?]/.test(plain[s - 2] ?? '')) break;
    s--;
  }
  let e = end;
  while (e < plain.length && e - end < max) {
    const ch = plain[e];
    if (ch === '\n') break;
    e++;
    if (/[.!?]/.test(ch) && (e >= plain.length || /[\s"”]/.test(plain[e]))) {
      if (plain[e] === '"' || plain[e] === '”') e++;
      break;
    }
  }
  return plain.slice(s, e).trim();
}
