// The word-level profile of a text: how many of its running words are at
// each CEFR-J level. This is a count, not an estimate: every word is looked
// up exactly as the hover dictionary does (inflections and contractions go to
// their base word), names and numbers are left out, and words that are in
// neither level list are reported separately.

import type { DictSource } from './types';
import { tokenize } from './tokenizer';
import { lookupToken, mainMeaning } from './lookup';
import { lemmaCandidates } from './morph';
import { LEVELS, levelOf, type Level } from '../levels';

export type LevelKey = Level | 'none';

export interface WordUse {
  lemma: string;
  level: LevelKey;
  /** times it occurs */
  count: number;
  /** offset of the first occurrence in the plain text */
  first: number;
  meaning: string;
}

export interface TextProfile {
  /** running words counted (names and numbers excluded) */
  tokens: number;
  /** running words per level */
  counts: Record<LevelKey, number>;
  /** share (0–1) of counted words at A1–B1, the 共通テスト range */
  within: number;
  /** distinct words above B1, hardest and most frequent first */
  above: WordUse[];
  /** distinct words in neither level list (rare or technical words, abbreviations) */
  unlisted: WordUse[];
  /** running words left out as probable names */
  names: number;
}

const ORDER: Record<LevelKey, number> = { C2: 0, C1: 1, B2: 2, B1: 3, A2: 4, A1: 5, none: 6 };

export function emptyCounts(): Record<LevelKey, number> {
  return { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0, none: 0 };
}

export function profileText(plain: string, dict: DictSource): TextProfile {
  const tokens = tokenize(plain);
  const counts = emptyCounts();
  const uses = new Map<string, WordUse>();
  let total = 0;
  let names = 0;

  for (let i = 0; i < tokens.length; i++) {
    if (!tokens[i].word) continue;
    const res = lookupToken(dict, tokens, i);
    if (!res) continue; // numbers
    if (res.hint === 'proper') {
      names++;
      continue;
    }
    // the word itself (not a phrase it starts): the first reading that has a level,
    // the same reading the popup shows first; hyphenated parts count as the hardest part
    const words = res.entries.filter((e) => !e.isPhrase);
    let level: LevelKey = 'none';
    let pick = words[0];
    if (res.parts) {
      for (const e of words) {
        const l = levelOf(e.entry.l);
        if (l && (level === 'none' || ORDER[l] < ORDER[level])) {
          level = l;
          pick = e;
        }
      }
    } else {
      const withLevel = words.find((e) => levelOf(e.entry.l));
      if (withLevel) {
        pick = withLevel;
        level = levelOf(withLevel.entry.l)!;
      }
    }
    let lemma = res.parts ? res.surface.toLowerCase() : (pick?.key ?? res.surface.toLowerCase());
    let meaning = pick ? mainMeaning(pick.entry) : '';
    // contractions count as their main word: "didn't" -> do, "she's" -> she
    if (level === 'none' && res.note) {
      const head = res.note.expansion.split(/[ /+]/)[0].toLowerCase();
      for (const c of lemmaCandidates(head, dict)) {
        const e = dict.entry(c.lemma);
        const l = levelOf(e?.l);
        if (e && l) {
          level = l;
          lemma = c.lemma;
          meaning = mainMeaning(e);
          break;
        }
      }
    }
    total++;
    counts[level]++;
    const u = uses.get(lemma);
    if (u) u.count++;
    else uses.set(lemma, { lemma, level, count: 1, first: res.start, meaning });
  }

  const sort = (a: WordUse, b: WordUse) => ORDER[a.level] - ORDER[b.level] || b.count - a.count || a.lemma.localeCompare(b.lemma);
  const all = [...uses.values()];
  return {
    tokens: total,
    counts,
    within: total ? (counts.A1 + counts.A2 + counts.B1) / total : 0,
    above: all.filter((u) => u.level === 'B2' || u.level === 'C1' || u.level === 'C2').sort(sort),
    unlisted: all.filter((u) => u.level === 'none').sort(sort),
    names,
  };
}

/** Percentages per level that add up to 100 (largest-remainder rounding). */
export function percents(counts: Record<LevelKey, number>): Record<LevelKey, number> {
  const keys = [...LEVELS, 'none'] as LevelKey[];
  const total = keys.reduce((s, k) => s + counts[k], 0);
  const out = emptyCounts();
  if (!total) return out;
  const raw = keys.map((k) => ({ k, v: (100 * counts[k]) / total }));
  let used = 0;
  for (const r of raw) {
    out[r.k] = Math.floor(r.v);
    used += out[r.k];
  }
  raw.sort((a, b) => b.v - Math.floor(b.v) - (a.v - Math.floor(a.v)));
  for (let i = 0; used < 100 && i < raw.length; i++, used++) out[raw[i].k]++;
  return out;
}
