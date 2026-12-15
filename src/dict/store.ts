// Loads dictionary shards on demand and keeps them in memory and in the
// browser's Cache Storage (so the next visit works instantly and offline).

import type { DictSource, Entry, FormCode, Meta, Shard } from './types';
import { shardKey } from './types';
import { normalizeWord } from './tokenizer';
import { wordsNeeded } from './lookup';

const BASE = '/dict/';
const CACHE_PREFIX = 'bbl-dict-';

let meta: Meta | null = null;
let forms: Record<string, [string, FormCode][]> = {};
let initPromise: Promise<void> | null = null;
const shards = new Map<string, Shard>();
const loading = new Map<string, Promise<void>>();

async function cachedJson<T>(file: string): Promise<T> {
  const url = `${BASE}${file}?v=${meta?.version ?? '0'}`;
  let cache: Cache | null = null;
  try {
    if ('caches' in self) cache = await caches.open(CACHE_PREFIX + (meta?.version ?? '0'));
  } catch {
    cache = null; // Cache Storage can be unavailable (private mode, http)
  }
  if (cache) {
    const hit = await cache.match(url);
    if (hit) return hit.json();
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Dictionary file ${file}: ${res.status}`);
  if (cache) {
    try {
      await cache.put(url, res.clone());
    } catch {
      /* quota: fine, we still have it in memory */
    }
  }
  return res.json();
}

/** The loaded dictionary's version ('' until it is loaded). */
export function dictVersion(): string {
  return meta?.version ?? '';
}

export function initDictionary(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const res = await fetch(`${BASE}meta.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Dictionary not available');
      meta = await res.json();
      forms = await cachedJson('forms.json');
      // drop caches from older dictionary versions
      try {
        if ('caches' in self) {
          for (const name of await caches.keys()) {
            if (name.startsWith(CACHE_PREFIX) && name !== CACHE_PREFIX + meta!.version) await caches.delete(name);
          }
        }
      } catch {
        /* ignore */
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

function keyOf(word: string): string {
  return shardKey(word, meta?.split ?? []);
}

function loadShard(key: string): Promise<void> {
  if (shards.has(key)) return Promise.resolve();
  let p = loading.get(key);
  if (!p) {
    p = cachedJson<Shard>(`${key}.json`)
      .then((s) => {
        shards.set(key, s);
      })
      .catch(() => {
        shards.set(key, { e: {}, p: {} }); // missing shard = no words with that prefix
      })
      .finally(() => loading.delete(key));
    loading.set(key, p);
  }
  return p;
}

/** Make sure every shard needed to look up these words is in memory. */
export async function prepareWords(words: string[]): Promise<void> {
  await initDictionary();
  const keys = new Set<string>();
  for (const w of words) for (const n of wordsNeeded(w, (x) => forms[x])) keys.add(keyOf(n));
  await Promise.all([...keys].map(loadShard));
}

/** True if prepareWords would not need the network. */
export function isPrepared(words: string[]): boolean {
  if (!meta) return false;
  for (const w of words) for (const n of wordsNeeded(w, (x) => forms[x])) if (!shards.has(keyOf(n))) return false;
  return true;
}

/** Load shards for a whole text in the background, a few at a time. */
export async function prefetchText(words: string[], concurrency = 4): Promise<void> {
  await initDictionary();
  const keys = new Set<string>();
  for (const w of new Set(words.map(normalizeWord))) {
    for (const n of wordsNeeded(w, (x) => forms[x])) keys.add(keyOf(n));
  }
  const queue = [...keys].filter((k) => !shards.has(k));
  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length) await loadShard(queue.shift()!);
  });
  await Promise.all(workers);
}

export const browserDict: DictSource = {
  entry(word: string): Entry | undefined {
    return shards.get(keyOf(word))?.e[word];
  },
  forms(word: string) {
    return forms[word];
  },
  phraseMax(first: string): number {
    return shards.get(keyOf(first))?.p[first] ?? 0;
  },
};
