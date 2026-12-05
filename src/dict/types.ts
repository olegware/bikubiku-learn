// Shapes of the generated dictionary files (see scripts/build-dictionary.mjs).

/** [pos code, senses]. pos: n v a r p c o d i x, "pv" phrasal verb, "h" expression, "" unknown. */
export type SenseGroup = [string, string[]];

export interface Variant {
  h?: string; // original spelling when it differs from the key (e.g. "English")
  s: SenseGroup[];
  n?: string; // contraction expansion, e.g. "do not"
  j?: 1; // meanings are Japanese words from JMdict (phrasal verbs)
}

export interface Entry {
  v: Variant[];
  i?: string[]; // IPA
  l?: string; // CEFR-J level
  r?: [string, string][]; // related Japanese words [kanji or '', kana]
  ps?: string; // parts of speech, for checking inflections
}

export interface Shard {
  e: Record<string, Entry>;
  p: Record<string, number>; // first word -> longest phrase (in words)
}

export interface Meta {
  version: string;
  split: string[];
  entries: number;
}

export type FormCode = 'past' | 'pp' | 'pastpp' | 'ing' | 'pl' | 's3' | 'pls3' | 'pres' | 'comp' | 'sup';

/** Synchronous view of whatever shards are loaded. */
export interface DictSource {
  entry(word: string): Entry | undefined;
  forms(word: string): [string, FormCode][] | undefined;
  phraseMax(firstWord: string): number;
}

export function shardKey(word: string, split: readonly string[] = []): string {
  const ok = (ch: string | undefined) => (ch && ch >= 'a' && ch <= 'z' ? ch : '_');
  const two = ok(word[0]) + ok(word[1]);
  return split.includes(two) ? two + ok(word[2]) : two;
}
