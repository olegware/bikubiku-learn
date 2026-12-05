#!/usr/bin/env node
// Builds the browser dictionary in public/dict/ from pinned open sources.
//
//   npm run dict                     download (cached in .dict-cache/) and build
//   npm run dict -- --update-hashes  record checksums after changing a version
//
// Output (all JSON, fetched lazily by the reader):
//   public/dict/<ab>.json   entries whose headword starts with "ab" (non a-z -> "_")
//   public/dict/forms.json  irregular / listed forms: went -> go (past) ...
//   public/dict/meta.json   version, counts, which prefixes are split further
//   public/dict/LICENSE.txt licence notice for the generated files
//
// Each entry: { v: [{ h?, s: [[pos, [sense...]]...], n?, j? }], i?: [ipa], l?: level, r?: [[kanji, kana]], ps?: "nv" }

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';
import * as tar from 'tar';
import { arpabetToIpa } from './lib/ipa.mjs';
import { cleanSense, groupSenses, parseContraction, parsePointer, splitSenses } from './lib/ejdict.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.dict-cache');
const OUT = path.join(ROOT, 'public', 'dict');
const SOURCES_FILE = path.join(ROOT, 'scripts', 'dict-sources.json');
const SOURCES = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
const UPDATE_HASHES = process.argv.includes('--update-hashes');
const MAX_SHARD_BYTES = 900_000;

const log = (...a) => console.log('[dict]', ...a);

// ---------------------------------------------------------------- download

async function download(url, name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, name);
  if (!fs.existsSync(file)) {
    log('downloading', url);
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  const buf = fs.readFileSync(file);
  const hash = createHash('sha256').update(buf).digest('hex');
  const want = SOURCES.sha256[name];
  if (want && want !== hash && !UPDATE_HASHES) {
    throw new Error(`Checksum mismatch for ${name}. Delete .dict-cache/${name} and retry, or run with --update-hashes if you changed the version.`);
  }
  if (!want || UPDATE_HASHES) SOURCES.sha256[name] = hash;
  return buf;
}

const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(vars[k]).replace(/%2B/g, '+'));

// ---------------------------------------------------------------- helpers

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const minLevel = (a, b) => (!a ? b : !b ? a : LEVELS.indexOf(a) <= LEVELS.indexOf(b) ? a : b);

const CEFR_POS = {
  noun: 'n', verb: 'v', adjective: 'a', adverb: 'r', preposition: 'p', conjunction: 'c', pronoun: 'o',
  determiner: 'd', interjection: 'i', 'modal auxiliary': 'x', 'be-verb': 'v', 'do-verb': 'v', 'have-verb': 'v',
  number: 'd', 'infinitive-to': 'p',
};

function shardKey(word) {
  const a = word[0] ?? '_';
  const b = word[1] ?? '_';
  const ok = (ch) => (/[a-z]/.test(ch) ? ch : '_');
  return ok(a) + ok(b);
}

function addToSet(map, key, value) {
  let s = map.get(key);
  if (!s) map.set(key, (s = new Set()));
  s.add(value);
}

// ---------------------------------------------------------------- main

async function main() {
  // ---- WordNet: exception lists + parts of speech
  const wnTgz = await download(SOURCES.wordnet.url, `wndb-with-exceptions-${SOURCES.wordnet.version}.tgz`);
  const wnDir = path.join(CACHE, `wordnet-${SOURCES.wordnet.version}`);
  if (!fs.existsSync(path.join(wnDir, 'package', 'data', 'verb.exc'))) {
    fs.mkdirSync(wnDir, { recursive: true });
    fs.writeFileSync(path.join(wnDir, 'pkg.tgz'), wnTgz);
    await tar.x({ file: path.join(wnDir, 'pkg.tgz'), cwd: wnDir });
    await tar.x({ file: path.join(wnDir, 'package', 'WNdb-3.0.tar.gz'), cwd: wnDir, filter: (p) => /dict\/index\.(noun|verb|adj|adv)$/.test(p) });
  }
  const posSet = new Map(); // word -> Set(pos)
  const wnPhrasalVerbs = new Set();
  for (const [file, pos] of [['noun', 'n'], ['verb', 'v'], ['adj', 'a'], ['adv', 'r']]) {
    const text = fs.readFileSync(path.join(wnDir, 'dict', `index.${file}`), 'utf8');
    for (const line of text.split('\n')) {
      if (!line || line.startsWith(' ')) continue;
      const lemma = line.slice(0, line.indexOf(' '));
      if (!lemma.includes('_')) addToSet(posSet, lemma.toLowerCase(), pos);
      else if (pos === 'v') wnPhrasalVerbs.add(lemma.replace(/_/g, ' ').toLowerCase());
    }
  }

  // ---- CEFR-J levels and parts of speech
  const levels = new Map();
  const cefrPos = new Map(); // word -> Set(pos)
  const posLevel = new Map(); // "word|pos" -> level
  for (const tpl of SOURCES.cefrj.urls) {
    const url = fill(tpl, SOURCES.cefrj);
    const buf = await download(url, path.basename(new URL(url).pathname));
    const rows = parseCsv(buf.toString('utf8'));
    for (const row of rows.slice(1)) {
      const [head, pos, level] = row;
      if (!head || !LEVELS.includes(level)) continue;
      for (const variant of head.split('/')) {
        const w = variant.trim().toLowerCase();
        if (!w) continue;
        levels.set(w, minLevel(levels.get(w), level));
        const p = CEFR_POS[pos];
        if (p) {
          addToSet(cefrPos, w, p);
          const k = `${w}|${p}`;
          posLevel.set(k, minLevel(posLevel.get(k), level));
        }
      }
    }
  }
  for (const [w, set] of cefrPos) for (const p of set) addToSet(posSet, w, p);

  // ---- irregular verbs (hand-written table)
  const irregular = []; // [base, pasts[], pps[]]
  for (const line of fs.readFileSync(path.join(ROOT, 'scripts', 'data', 'irregular-verbs.tsv'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [base, past, pp] = line.split('\t');
    irregular.push([base, past.split('/'), pp.split('/')]);
  }

  // ---- EJDict
  const ej = new Map(); // lower -> [{ h, senses: [] , n }]
  const forms = new Map(); // surface -> Map(lemma -> Set(form))
  const addForm = (surface, lemma, form) => {
    surface = surface.toLowerCase();
    lemma = lemma.toLowerCase();
    if (!surface || !lemma || surface === lemma) return;
    let m = forms.get(surface);
    if (!m) forms.set(surface, (m = new Map()));
    let s = m.get(lemma);
    if (!s) m.set(lemma, (s = new Set()));
    s.add(form);
  };
  let ejLines = 0;
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    const url = fill(SOURCES.ejdict.urlTemplate, { commit: SOURCES.ejdict.commit, letter });
    const text = (await download(url, `ejdict-${letter}.txt`)).toString('utf8');
    for (const line of text.split('\n')) {
      const tab = line.indexOf('\t');
      if (tab <= 0) continue;
      ejLines++;
      const heads = line
        .slice(0, tab)
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);
      const body = line.slice(tab + 1).trim();
      const senses = [];
      let contraction = null;
      const pointers = [];
      for (const raw of splitSenses(body)) {
        const ptr = parsePointer(raw);
        if (ptr) {
          pointers.push(ptr);
          continue;
        }
        const con = parseContraction(raw);
        if (con) {
          contraction = con;
          continue;
        }
        const s = cleanSense(raw);
        if (s) senses.push(s);
      }
      for (const head of heads) {
        const lower = head.toLowerCase();
        for (const ptr of pointers) addForm(lower, ptr.lemma, ptr.form);
        if (senses.length === 0 && !contraction) continue;
        let list = ej.get(lower);
        if (!list) ej.set(lower, (list = []));
        const same = list.find((v) => v.h === head);
        if (same) same.senses.push(...senses.filter((x) => !same.senses.includes(x)));
        else list.push({ h: head, senses: [...senses], n: contraction });
      }
    }
  }
  log('EJDict lines', ejLines, 'headwords', ej.size);

  // ---- learner phrase list (hand-written)
  const phraseKinds = new Map();
  for (const line of fs.readFileSync(path.join(ROOT, 'scripts', 'data', 'phrases-ja.tsv'), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [phrase, kind, meanings] = line.split('\t');
    const lower = phrase.trim().toLowerCase();
    phraseKinds.set(lower, kind);
    const senses = splitSenses(meanings).map(cleanSense).filter(Boolean);
    const list = ej.get(lower);
    if (list) list[0].senses.unshift(...senses.filter((s) => !list[0].senses.includes(s)));
    else ej.set(lower, [{ h: lower, senses, n: null, curated: kind }]);
  }

  // ---- WordNet exception lists -> forms
  const exc = (name) => fs.readFileSync(path.join(wnDir, 'package', 'data', `${name}.exc`), 'utf8').split('\n');
  const irrPast = new Map();
  const irrPp = new Map();
  for (const [base, pasts, pps] of irregular) {
    for (const p of pasts) addToSet(irrPast, p, base);
    for (const p of pps) addToSet(irrPp, p, base);
  }
  for (const [base, pasts, pps] of irregular) {
    for (const p of pasts) addForm(p, base, irrPp.get(p)?.has(base) ? 'pastpp' : 'past');
    for (const p of pps) if (!irrPast.get(p)?.has(base)) addForm(p, base, 'pp');
  }
  for (const [surface, lemma, form] of [
    ['is', 'be', 's3'], ['am', 'be', 'pres'], ['are', 'be', 'pres'], ['has', 'have', 's3'],
    ['does', 'do', 's3'], ['goes', 'go', 's3'], ["'s", 'be', 's3'],
  ]) addForm(surface, lemma, form);
  for (const line of exc('verb')) {
    const [surface, ...lemmas] = line.trim().split(/\s+/);
    if (!surface || surface.includes('_')) continue;
    for (const lemma of lemmas) {
      if (lemma.includes('_')) continue;
      if (forms.get(surface)?.has(lemma)) continue;
      const form = /ing$/.test(surface) ? 'ing' : /s$/.test(surface) && !/ss$/.test(surface) ? 's3' : 'pastpp';
      addForm(surface, lemma, form);
    }
  }
  for (const line of exc('noun')) {
    const [surface, ...lemmas] = line.trim().split(/\s+/);
    if (!surface || surface.includes('_')) continue;
    for (const lemma of lemmas) if (!lemma.includes('_')) addForm(surface, lemma, 'pl');
  }
  for (const name of ['adj', 'adv']) {
    for (const line of exc(name)) {
      const [surface, ...lemmas] = line.trim().split(/\s+/);
      if (!surface || surface.includes('_')) continue;
      for (const lemma of lemmas) addForm(surface, lemma, /st$/.test(surface) ? 'sup' : 'comp');
    }
  }

  // ---- CMU pronunciations
  const cmuText = (await download(fill(SOURCES.cmudict.url, SOURCES.cmudict), 'cmudict.dict')).toString('utf8');
  const ipa = new Map();
  for (const line of cmuText.split('\n')) {
    const m = /^([^\s(]+)(?:\(\d+\))?\s+(.+?)(?:\s+#.*)?$/.exec(line);
    if (!m) continue;
    const word = m[1].toLowerCase();
    const value = arpabetToIpa(m[2]);
    let list = ipa.get(word);
    if (!list) ipa.set(word, (list = []));
    if (!list.includes(value) && list.length < 2) list.push(value);
  }

  // ---- JMdict reverse index (Japanese words whose English gloss is the headword)
  const jmTag = SOURCES.jmdict.tag;
  const jmZip = await download(fill(SOURCES.jmdict.url, { tag: jmTag }), `jmdict-eng-${jmTag}.json.zip`);
  log('unzipping JMdict');
  const files = unzipSync(new Uint8Array(jmZip));
  const jmName = Object.keys(files).find((n) => n.endsWith('.json'));
  const jm = JSON.parse(strFromU8(files[jmName]));
  delete files[jmName];
  log('JMdict entries', jm.words.length, 'dictDate', jm.dictDate);

  const targets = new Set(ej.keys());
  for (const p of wnPhrasalVerbs) if (/^\S+ (up|down|out|off|on|in|away|back|over|through|along|around|about|after|for|into|with|at|by|to|across)$/.test(p)) targets.add(p);

  const normGloss = (g) => {
    let s = g.toLowerCase();
    let prev;
    do {
      prev = s;
      s = s.replace(/\([^()]*\)/g, ' ');
    } while (s !== prev);
    s = s.replace(/\b(something|someone|somebody|one's|oneself|sth|sb)\b/g, ' ');
    s = s.replace(/\s+/g, ' ').trim().replace(/[.!?;:]+$/, '');
    const verb = s.startsWith('to ');
    if (verb) s = s.slice(3);
    s = s.replace(/^(a|an|the) /, '');
    return { key: s.trim(), verb };
  };
  const reverse = new Map(); // headword -> candidates
  for (const e of jm.words) {
    const kanjiForm = e.kanji.find((k) => k.common) ?? e.kanji[0];
    const kana = (e.kana.find((k) => k.common && (k.appliesToKanji.includes('*') || !kanjiForm || k.appliesToKanji.includes(kanjiForm.text))) ?? e.kana[0])?.text;
    if (!kana) continue;
    const common = e.kanji.some((k) => k.common) || e.kana.some((k) => k.common);
    const uk = e.sense[0]?.misc?.includes('uk');
    const display = uk || !kanjiForm ? '' : kanjiForm.text;
    const allKanji = e.kanji.map((k) => k.text);
    e.sense.forEach((sense, si) => {
      if (sense.misc?.some((m) => ['arch', 'obs', 'rare', 'vulg', 'X', 'sens', 'derog'].includes(m))) return;
      const marked = sense.misc?.some((m) => ['col', 'fem', 'male', 'dated', 'hum', 'sl', 'chn', 'joc', 'poet', 'hon'].includes(m));
      sense.gloss.forEach((g, gi) => {
        if (/^[A-Z]{2,}$/.test(g.text)) return; // acronyms such as "CAN"
        const { key } = normGloss(g.text);
        if (!targets.has(key)) return;
        const exact = g.text.toLowerCase() === key || g.text.toLowerCase() === `to ${key}`;
        let list = reverse.get(key);
        if (!list) reverse.set(key, (list = []));
        list.push({
          k: display,
          ks: allKanji,
          r: kana,
          common,
          si,
          gi,
          n: sense.gloss.length,
          exact,
          field: (sense.field?.length ?? 0) > 0,
          marked,
          verb: g.text.toLowerCase().startsWith('to '),
        });
      });
    });
  }

  const KATA = /^[゠-ヿ・ー]+$/;
  const BOUND = '[,;、『』()（）\\s…〈〉《》]';
  const appears = (text, word) => {
    if (!word) return false;
    if (word.length >= 2) return text.includes(word);
    return new RegExp(`(^|${BOUND})${word}(${BOUND}|[はがのをにでともへ]|$)`).test(text);
  };
  const relatedFor = (key, primaryPos = '') => {
    const list = reverse.get(key);
    if (!list) return undefined;
    const ejText = (ej.get(key) ?? []).flatMap((v) => v.senses).join(' ');
    const scored = list
      .map((c) => {
        const found = c.ks.find((k) => appears(ejText, k));
        if (found && !c.k) c = { ...c, k: c.r === found ? '' : c.k };
        else if (found) c = { ...c, k: found };
        const word = c.k || c.r;
        const inEj = !!found || appears(ejText, c.r);
        const coreInEj = ejText.includes(`『${word}』`);
        let score = (c.common ? 5 : 0) + (inEj ? 4 : 0) + (coreInEj ? 2 : 0) + (c.gi === 0 ? 2 : 0) + (c.si === 0 ? 1.5 : 0) + (c.exact ? 1 : 0);
        score -= 0.3 * (c.n - 1);
        if (KATA.test(word)) score -= 1.5;
        if (word.length > 4) score -= 0.5;
        if (word.length === 1 && !inEj) score -= 1.5;
        if (c.marked) score -= 2.5;
        if (primaryPos === 'v' && c.verb) score += 2.5;
        if (primaryPos && primaryPos !== 'v' && !c.verb) score += 1;
        const tooShort = !c.k && c.r.length <= 1;
        return { ...c, score, keep: (inEj || (c.common && c.exact && !c.field)) && !tooShort };
      })
      .filter((c) => c.keep)
      .sort((a, b) => b.score - a.score);
    const seen = new Set();
    const out = [];
    for (const c of scored) {
      const id = c.k || c.r;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push([c.k, c.r]);
      if (out.length >= 4) break;
    }
    return out.length ? out : undefined;
  };

  // ---- JMdict-only phrasal verbs (meanings = Japanese words)
  let jmPhrases = 0;
  for (const p of targets) {
    if (ej.has(p) || !wnPhrasalVerbs.has(p)) continue;
    const rel = relatedFor(p);
    if (!rel || rel.length === 0) continue;
    const words = rel.map(([k, r]) => (k ? `${k}（${r}）` : r));
    ej.set(p, [{ h: p, senses: [words.join(',')], n: null, curated: 'pv', fromJm: true }]);
    jmPhrases++;
  }
  log('phrases from JMdict', jmPhrases);

  // ---- assemble entries
  const entries = new Map();
  const phraseIndex = new Map(); // shardKey -> { firstWord: maxWords }
  for (const [key, variants] of ej) {
    const primary = new Map([...(cefrPos.get(key) ?? [])].map((p) => [p, LEVELS.indexOf(posLevel.get(`${key}|${p}`))]));
    const allowed = cefrPos.get(key) ?? posSet.get(key) ?? new Set();
    const isPhrase = key.includes(' ');
    const v = variants.map((variant) => {
      // English-only senses (abbreviation expansions like "answer") go last
      const late = (x) => /^[\x20-\x7E]+$/.test(x) || /アルファベットの第\d+字|音階の|化学記号/.test(x);
      variant.senses = [...variant.senses.filter((x) => !late(x)), ...variant.senses.filter(late)];
      if (key === 'a' || key === 'an') variant.senses.sort((x, y) => (y.includes('不定冠詞') ? 1 : 0) - (x.includes('不定冠詞') ? 1 : 0));
      let s;
      if (variant.curated) s = [[variant.curated === 'pv' ? 'pv' : 'h', variant.senses]];
      else if (isPhrase) s = [['', variant.senses]];
      else s = groupSenses(variant.senses, allowed, primary);
      const out = { s };
      if (variant.h !== key) out.h = variant.h;
      if (variant.n) out.n = variant.n;
      if (variant.fromJm) out.j = 1;
      return out;
    });
    // drop variants that repeat another variant's meanings (e.g. "I" and "i")
    const seenSenses = new Set();
    for (let i = v.length - 1; i >= 0; i--) v[i]._k = JSON.stringify(v[i].s);
    const pref = (x) => (key === 'i' ? (x.h === 'I' ? 0 : 1) : x.h ? 1 : 0);
    v.sort((a, b) => pref(a) - pref(b));
    const uniq = v.filter((x) => (seenSenses.has(x._k) ? false : (seenSenses.add(x._k), true)));
    v.length = 0;
    for (const x of uniq) {
      delete x._k;
      v.push(x);
    }
    const entry = { v };
    if (!isPhrase) {
      const pr = ipa.get(key);
      if (pr) entry.i = pr;
      // parts of speech for checking inflection rules: the learner list when the
      // word is in it (fewer rare senses), otherwise WordNet
      const known = cefrPos.get(key) ?? posSet.get(key);
      if (known?.size) entry.ps = [...known].sort().join('');
    }
    const lv = levels.get(key);
    if (lv) entry.l = lv;
    const firstPos = v[0]?.s?.[0]?.[0] ?? '';
    const rel = variants[0].fromJm ? undefined : relatedFor(key, firstPos === 'pv' ? 'v' : firstPos);
    if (rel) entry.r = rel;
    entries.set(key, entry);
    if (isPhrase) {
      const words = key.split(' ');
      const sk = shardKey(words[0]);
      let idx = phraseIndex.get(sk);
      if (!idx) phraseIndex.set(sk, (idx = {}));
      idx[words[0]] = Math.max(idx[words[0]] ?? 0, words.length);
    }
  }

  // ---- forms table
  const formsOut = {};
  for (const [surface, lemmas] of [...forms].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const list = [];
    for (const [lemma, set] of lemmas) {
      if (!entries.has(lemma)) continue;
      let form = [...set][0];
      if (set.has('past') && set.has('pp')) form = 'pastpp';
      else if (set.has('pastpp')) form = 'pastpp';
      list.push([lemma, form]);
    }
    if (list.length) formsOut[surface] = list;
  }

  // ---- write shards
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const shards = new Map();
  for (const [key, entry] of [...entries].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const sk = shardKey(key);
    let s = shards.get(sk);
    if (!s) shards.set(sk, (s = {}));
    s[key] = entry;
  }
  const split = [];
  let total = 0;
  let maxSize = 0;
  const writeShard = (name, e, p) => {
    const json = JSON.stringify({ e, p: p ?? {} });
    fs.writeFileSync(path.join(OUT, `${name}.json`), json);
    total += Buffer.byteLength(json);
    maxSize = Math.max(maxSize, Buffer.byteLength(json));
    return Buffer.byteLength(json);
  };
  for (const [sk, e] of shards) {
    const p = phraseIndex.get(sk);
    const size = Buffer.byteLength(JSON.stringify({ e, p }));
    if (size <= MAX_SHARD_BYTES) {
      writeShard(sk, e, p);
      continue;
    }
    // too big: split by third letter
    split.push(sk);
    const sub = new Map();
    for (const [key, entry] of Object.entries(e)) {
      const third = /[a-z]/.test(key[2] ?? '') ? key[2] : '_';
      let o = sub.get(third);
      if (!o) sub.set(third, (o = {}));
      o[key] = entry;
    }
    for (const [third, o] of sub) {
      const pp = {};
      for (const [w, n] of Object.entries(p ?? {})) if ((/[a-z]/.test(w[2] ?? '') ? w[2] : '_') === third) pp[w] = n;
      writeShard(sk + third, o, pp);
    }
  }
  fs.writeFileSync(path.join(OUT, 'forms.json'), JSON.stringify(formsOut));

  const version = createHash('sha256')
    .update(JSON.stringify(SOURCES.sha256))
    .update(fs.readFileSync(path.join(ROOT, 'scripts', 'data', 'phrases-ja.tsv')))
    .update(fs.readFileSync(path.join(ROOT, 'scripts', 'data', 'irregular-verbs.tsv')))
    .update(fs.readFileSync(fileURLToPath(import.meta.url)))
    .update(fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'ejdict.mjs')))
    .update(fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'ipa.mjs')))
    .digest('hex')
    .slice(0, 12);
  const meta = {
    version,
    split,
    entries: entries.size,
    forms: Object.keys(formsOut).length,
    sources: {
      ejdict: SOURCES.ejdict.commit,
      cmudict: SOURCES.cmudict.commit,
      cefrj: SOURCES.cefrj.commit,
      wordnet: SOURCES.wordnet.version,
      jmdict: `${jmTag} (dictDate ${jm.dictDate})`,
    },
  };
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));
  fs.writeFileSync(
    path.join(OUT, 'LICENSE.txt'),
    `Biku Biku Learn dictionary files (generated by scripts/build-dictionary.mjs)

These files combine:
- EJDict-hand (kujirahand) - public domain (CC0)
- JMdict, Electronic Dictionary Research and Development Group - CC BY-SA 4.0
  (via jmdict-simplified by scriptin). https://www.edrdg.org/edrdg/licence.html
- CMU Pronouncing Dictionary, Carnegie Mellon University - BSD-style licence
- The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of
  Foreign Studies (free for research and commercial use with citation)
- Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs - CC BY-SA 4.0
- WordNet 3.0, Princeton University - WordNet 3.0 licence
- Biku Biku Learn learner phrase list and irregular verb table - CC0

Because they contain material derived from JMdict and the Octanove profile,
these generated files are distributed under CC BY-SA 4.0.
`,
  );

  if (UPDATE_HASHES || Object.keys(SOURCES.sha256).length) {
    fs.writeFileSync(SOURCES_FILE, JSON.stringify(SOURCES, null, 2) + '\n');
  }
  log(`entries ${entries.size}, forms ${meta.forms}, shards ${fs.readdirSync(OUT).length - 3}, split ${split.join(',') || 'none'}`);
  log(`total ${(total / 1e6).toFixed(1)} MB, largest shard ${(maxSize / 1e3).toFixed(0)} kB, version ${version}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
