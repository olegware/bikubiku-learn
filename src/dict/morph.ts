// Lemmatizer: which dictionary headwords can a surface form belong to?
// Order of checks (SPEC "Lookup rules"): exact -> irregular table -> suffix
// rules validated against the dictionary -> hyphen split. Contractions are
// handled in lookup.ts before this.

import type { DictSource, Entry, FormCode } from './types';

export interface Candidate {
  lemma: string;
  form?: FormCode;
  via: 'exact' | 'irregular' | 'rule';
}

interface Rule {
  suffix: string;
  add: string;
  form: FormCode;
  pos: string; // allowed parts of speech of the lemma
  double?: boolean; // stopped -> stop (drop doubled consonant)
}

// Most specific suffixes first.
const RULES: Rule[] = [
  { suffix: 'ies', add: 'y', form: 'pls3', pos: 'nv' },
  { suffix: 'ves', add: 'f', form: 'pl', pos: 'n' },
  { suffix: 'ves', add: 'fe', form: 'pl', pos: 'n' },
  { suffix: 'es', add: '', form: 'pls3', pos: 'nv' },
  { suffix: 's', add: '', form: 'pls3', pos: 'nv' },
  { suffix: 'ied', add: 'y', form: 'pastpp', pos: 'v' },
  { suffix: 'ed', add: '', form: 'pastpp', pos: 'v', double: true },
  { suffix: 'ed', add: '', form: 'pastpp', pos: 'v' },
  { suffix: 'd', add: '', form: 'pastpp', pos: 'v' },
  { suffix: 'ying', add: 'ie', form: 'ing', pos: 'v' },
  { suffix: 'ing', add: '', form: 'ing', pos: 'v', double: true },
  { suffix: 'ing', add: '', form: 'ing', pos: 'v' },
  { suffix: 'ing', add: 'e', form: 'ing', pos: 'v' },
  { suffix: 'ier', add: 'y', form: 'comp', pos: 'ar' },
  { suffix: 'er', add: '', form: 'comp', pos: 'ar', double: true },
  { suffix: 'er', add: '', form: 'comp', pos: 'ar' },
  { suffix: 'r', add: '', form: 'comp', pos: 'ar' },
  { suffix: 'iest', add: 'y', form: 'sup', pos: 'ar' },
  { suffix: 'est', add: '', form: 'sup', pos: 'ar', double: true },
  { suffix: 'est', add: '', form: 'sup', pos: 'ar' },
  { suffix: 'st', add: '', form: 'sup', pos: 'ar' },
];

function applyRule(word: string, r: Rule): string | null {
  if (!word.endsWith(r.suffix)) return null;
  let stem = word.slice(0, word.length - r.suffix.length);
  if (r.double) {
    const n = stem.length;
    if (n < 3 || stem[n - 1] !== stem[n - 2] || !/[bdfgklmnprstvz]/.test(stem[n - 1])) return null;
    stem = stem.slice(0, -1);
  }
  stem += r.add;
  if (stem.length < 2) return null;
  // "-s" rule must not eat the s of "glass", "bus", "analysis"
  if (r.suffix === 's' && /(ss|us|is)$/.test(word)) return null;
  if (r.suffix === 'es' && !/(s|x|z|ch|sh|o)$/.test(stem)) return null;
  return stem;
}

/** Every stem a word could come from (no dictionary needed) — for prefetching shards. */
export function possibleStems(word: string): string[] {
  const out = new Set<string>();
  for (const r of RULES) {
    const s = applyRule(word, r);
    if (s) out.add(s);
  }
  return [...out];
}

function posOk(entry: Entry, allowed: string): boolean | null {
  if (!entry.ps) return null; // unknown
  for (const p of entry.ps) if (allowed.includes(p)) return true;
  return false;
}

function refinePls3(entry: Entry): FormCode {
  const ps = entry.ps ?? '';
  const n = ps.includes('n');
  const v = ps.includes('v');
  if (n && !v) return 'pl';
  if (v && !n) return 's3';
  return 'pls3';
}

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const levelRank = (e: Entry | undefined) => (e?.l ? LEVEL_ORDER.indexOf(e.l) : 99);

/** Dictionary headwords for one (lowercase) word, likeliest first. */
export function lemmaCandidates(word: string, dict: DictSource): Candidate[] {
  const exact = dict.entry(word);
  const derived: Candidate[] = [];
  const seen = new Set<string>([word]);

  for (const [lemma, form] of dict.forms(word) ?? []) {
    if (seen.has(lemma) || !dict.entry(lemma)) continue;
    seen.add(lemma);
    derived.push({ lemma, form, via: 'irregular' });
  }

  {
    for (const r of RULES) {
      const stem = applyRule(word, r);
      if (!stem || seen.has(stem)) continue;
      const e = dict.entry(stem);
      if (!e) continue;
      const ok = posOk(e, r.pos);
      if (ok === false) continue;
      if (ok === null && exact) continue; // unknown part of speech: only when nothing else matches
      seen.add(stem);
      derived.push({ lemma: stem, form: r.form === 'pls3' ? refinePls3(e) : r.form, via: 'rule' });
      break; // first matching rule is the likeliest
    }
  }

  if (!exact) return derived;
  const exactCand: Candidate = { lemma: word, via: 'exact' };
  if (derived.length === 0) return [exactCand];
  // An inflected reading usually wins ("saw" -> see) unless the word itself
  // is clearly the more basic one.
  const exactFirst = levelRank(exact) < levelRank(dict.entry(derived[0].lemma));
  return exactFirst ? [exactCand, ...derived] : [...derived, exactCand];
}
