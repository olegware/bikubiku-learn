// Turns a hovered token into dictionary results: phrases first (longest
// match), then the word itself, with form notes and contractions.

import type { DictSource, Entry, FormCode, Variant } from './types';
import { type Token, isNumberLike, normalizeWord } from './tokenizer';
import { lemmaCandidates, possibleStems } from './morph';

export interface ResultEntry {
  key: string; // dictionary key (lowercase)
  headword: string; // what to show
  entry: Entry;
  variants: Variant[];
  isPhrase: boolean;
  form?: { surface: string; lemma: string; form: FormCode };
}

export interface LookupResult {
  start: number; // span to underline (whole phrase for phrases)
  end: number;
  surface: string;
  entries: ResultEntry[];
  /** contraction or possessive note, e.g. "don't = do not" */
  note?: { surface: string; expansion: string; possessive?: boolean };
  hint?: 'proper' | 'notfound';
  /** parts of a hyphenated word looked up separately */
  parts?: boolean;
}

const MAX_PHRASE_WORDS = 5;
const POSSESSIVES = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);

// Contractions EJDict may not list. "'s" and "'d" are ambiguous.
const SUFFIX_CONTRACTIONS: [string, string, boolean?][] = [
  ["n't", 'not'],
  ["'re", 'are'],
  ["'ve", 'have'],
  ["'ll", 'will'],
  ["'m", 'am'],
  ["'d", 'would / had'],
  ["'s", 'is / has / 所有格（〜の）', true],
];
const SPECIAL_NT: Record<string, string> = { "won't": 'will', "can't": 'can', "shan't": 'shall', "ain't": 'am' };

function variantsFor(entry: Entry, surface: string): Variant[] {
  // Prefer the variant spelled like the text (March vs march).
  if (entry.v.length < 2) return entry.v;
  const exact = entry.v.find((v) => (v.h ?? '') === surface);
  if (!exact) return entry.v;
  return [exact, ...entry.v.filter((v) => v !== exact)];
}

function makeEntry(dict: DictSource, key: string, surfaceForCase: string, isPhrase: boolean): ResultEntry | null {
  const entry = dict.entry(key);
  if (!entry) return null;
  const variants = variantsFor(entry, surfaceForCase);
  return { key, headword: variants[0]?.h ?? key, entry, variants, isPhrase };
}

/** The word tokens following token i that can continue a phrase (no punctuation between). */
function followingWords(tokens: Token[], i: number, max: number): Token[] {
  const out: Token[] = [];
  let j = i + 1;
  while (out.length < max && j + 1 < tokens.length) {
    const gap = tokens[j];
    const next = tokens[j + 1];
    if (gap.word || !/^[ \t]+$|^\n$/.test(gap.text) || !next.word) break;
    out.push(next);
    j += 2;
  }
  return out;
}

function findPhrase(dict: DictSource, tokens: Token[], i: number, firstWords: { word: string; cand?: { lemma: string; form?: FormCode } }[]) {
  const follow = followingWords(tokens, i, MAX_PHRASE_WORDS - 1);
  if (follow.length === 0) return null;
  const rest = follow.map((t) => normalizeWord(t.text));
  for (let len = follow.length + 1; len >= 2; len--) {
    for (const fw of firstWords) {
      if (dict.phraseMax(fw.word) < len) continue;
      const tail = rest.slice(0, len - 1);
      const tries = [tail];
      if (tail.some((w) => POSSESSIVES.has(w))) tries.push(tail.map((w) => (POSSESSIVES.has(w) ? "one's" : w)));
      for (const t of tries) {
        const phrase = [fw.word, ...t].join(' ');
        if (dict.entry(phrase)) return { phrase, endToken: follow[len - 2], fw };
      }
    }
  }
  return null;
}

/** Look up the word token at index i. Returns null for numbers and punctuation. */
export function lookupToken(dict: DictSource, tokens: Token[], i: number): LookupResult | null {
  const tok = tokens[i];
  if (!tok || !tok.word || isNumberLike(tok.text)) return null;
  const surface = tok.text;
  const word = normalizeWord(surface);
  const result: LookupResult = { start: tok.start, end: tok.end, surface, entries: [] };

  // ---- contractions: don't, I'm, it's, Tom's
  let base = word;
  if (word.includes("'")) {
    const own = dict.entry(word);
    if (own) {
      const e = makeEntry(dict, word, surface, false)!;
      const n = e.variants.find((v) => v.n)?.n;
      if (n) result.note = { surface, expansion: n };
      // show the meaning of the main word too ("don't" -> do)
      result.entries.push(e);
      const head = n?.split(/[ /]/)[0];
      if (head && head !== word) {
        const he = makeEntry(dict, head, head, false);
        if (he) result.entries.push(he);
      }
      return result;
    }
    for (const [suf, expansion, possessive] of SUFFIX_CONTRACTIONS) {
      if (word.endsWith(suf) && word.length > suf.length) {
        base = SPECIAL_NT[word] ?? word.slice(0, -suf.length);
        result.note = { surface, expansion: `${base} + ${expansion}`, possessive };
        break;
      }
    }
  }

  // ---- phrases (longest first), first word may be inflected
  const firstCands = lemmaCandidates(base, dict);
  const firstWords = [{ word: base }, ...firstCands.filter((c) => c.lemma !== base).map((c) => ({ word: c.lemma, cand: c }))];
  if (!result.note) {
    const ph = findPhrase(dict, tokens, i, firstWords);
    if (ph) {
      const e = makeEntry(dict, ph.phrase, ph.phrase, true);
      if (e) {
        if (ph.fw.cand?.form) e.form = { surface, lemma: ph.fw.word, form: ph.fw.cand.form };
        result.entries.push(e);
        result.end = ph.endToken.end;
      }
    }
  }

  // ---- the word itself
  for (const c of firstCands) {
    const e = makeEntry(dict, c.lemma, c.via === 'exact' ? surface : c.lemma, false);
    if (!e) continue;
    if (c.form) e.form = { surface, lemma: c.lemma, form: c.form };
    result.entries.push(e);
  }

  // ---- hyphenated words: look up each part
  if (result.entries.length === 0 && base.includes('-')) {
    for (const part of base.split('-')) {
      const pc = lemmaCandidates(part, dict)[0];
      if (!pc) continue;
      const e = makeEntry(dict, pc.lemma, pc.lemma, false);
      if (!e) continue;
      if (pc.form) e.form = { surface: part, lemma: pc.lemma, form: pc.form };
      result.entries.push(e);
    }
    if (result.entries.length) result.parts = true;
  }

  const capitalized = /^[A-Z][a-z\u00C0-\u024F]/.test(surface);
  if (result.entries.length === 0) {
    result.hint = capitalized || /^[A-Z]/.test(surface) ? 'proper' : 'notfound';
  } else if (capitalized && !sentenceStart(tokens, i)) {
    // "Tom", "Rose" in the middle of a sentence: probably a name, unless the
    // dictionary itself spells it with a capital (English, Monday, Japan)
    const hasCapital = result.entries.some((e) => !e.isPhrase && e.variants.some((v) => v.h && /^[A-Z]/.test(v.h)));
    if (!hasCapital) result.hint = 'proper';
  }
  return result;
}

function sentenceStart(tokens: Token[], i: number): boolean {
  for (let j = i - 1; j >= 0; j--) {
    const t = tokens[j];
    if (t.word) return false;
    if (/[.!?\n"\u201c\u2014:]/.test(t.text)) return true;
  }
  return true;
}

/** Words whose shards must be loaded before looking up `word` (for prefetching). */
export function wordsNeeded(word: string, forms: (w: string) => [string, FormCode][] | undefined): string[] {
  const w = normalizeWord(word);
  const out = new Set<string>([w]);
  let base = w;
  if (w.includes("'")) {
    for (const [suf] of SUFFIX_CONTRACTIONS) {
      if (w.endsWith(suf) && w.length > suf.length) {
        base = SPECIAL_NT[w] ?? w.slice(0, -suf.length);
        out.add(base);
        break;
      }
    }
    const nt = w.split("'")[0];
    if (nt) out.add(nt);
  }
  for (const [lemma] of forms(base) ?? []) out.add(lemma);
  for (const s of possibleStems(base)) out.add(s);
  if (base.includes('-')) for (const part of base.split('-')) {
    out.add(part);
    for (const s of possibleStems(part)) out.add(s);
    for (const [lemma] of forms(part) ?? []) out.add(lemma);
  }
  return [...out];
}

/** The most important Japanese meaning of an entry (for My words, CSV). */
export function mainMeaning(entry: Entry): string {
  const v = entry.v[0];
  if (!v) return '';
  for (const [, senses] of v.s) {
    for (const s of senses) {
      const core = /『([^』]+)』/.exec(s);
      if (core) return core[1].replace(/[;；]$/, '');
    }
  }
  const first = v.s[0]?.[1]?.[0] ?? '';
  let plain = first;
  let prev;
  do {
    prev = plain;
    plain = plain.replace(/《[^《》]*》/g, '').replace(/〈[^〈〉]*〉/g, '').replace(/\([^()]*\)/g, '');
  } while (plain !== prev);
  return plain.split(/[,;、]/)[0].trim() || first.slice(0, 40);
}
