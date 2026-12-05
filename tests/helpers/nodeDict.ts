// A DictSource that reads the generated files from public/dict (for tests).
import fs from 'node:fs';
import path from 'node:path';
import type { DictSource, Entry, FormCode, Meta, Shard } from '../../src/dict/types';
import { shardKey } from '../../src/dict/types';

const DIR = path.resolve(__dirname, '../../public/dict');
const meta: Meta = JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8'));
const forms: Record<string, [string, FormCode][]> = JSON.parse(fs.readFileSync(path.join(DIR, 'forms.json'), 'utf8'));
const cache = new Map<string, Shard>();

function shard(word: string): Shard {
  const key = shardKey(word, meta.split);
  let s = cache.get(key);
  if (!s) {
    const file = path.join(DIR, `${key}.json`);
    s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { e: {}, p: {} };
    cache.set(key, s!);
  }
  return s!;
}

export const nodeDict: DictSource = {
  entry: (w: string): Entry | undefined => shard(w).e[w],
  forms: (w: string) => forms[w],
  phraseMax: (w: string) => shard(w).p[w] ?? 0,
};
