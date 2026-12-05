// Cleaning and part-of-speech grouping for EJDict-hand entries.
//
// EJDict format: "headword<TAB>sense / sense / sense". Inside a sense:
//   『…』 core meaning (shown bold)     〈C〉〈U〉 countable / uncountable
//   〈…〉 subject/object hint           《…》 usage note
//   《+『of』+『名』》 grammar pattern   (removed: hard to read)
// Senses come in part-of-speech order but are not labelled, so we guess the
// part of speech from the Japanese ending and check it against the parts of
// speech the word is known to have (CEFR-J and WordNet).

const FORM_PATTERNS = [
  [/^(.+?)の過去・過去分詞形?$/, 'pastpp'],
  [/^(.+?)の過去分詞形?$/, 'pp'],
  [/^(.+?)の過去形?$/, 'past'],
  [/^(.+?)の現在分詞形?$/, 'ing'],
  [/^(.+?)の複数形?(の一つ)?$/, 'pl'],
  [/^(.+?)の比較級$/, 'comp'],
  [/^(.+?)の最上級$/, 'sup'],
  [/^(.+?)の三人称単数現在形?$/, 's3'],
];

/** "goの過去" -> { lemma: "go", form: "past" } */
export function parsePointer(sense) {
  const s = sense.replace(/^=/, '').trim();
  for (const [re, form] of FORM_PATTERNS) {
    const m = re.exec(s);
    if (m && /^[A-Za-z][A-Za-z' .-]*$/.test(m[1].trim())) {
      return { lemma: m[1].trim().toLowerCase(), form };
    }
  }
  return null;
}

/** "do notの短縮形" -> "do not" */
export function parseContraction(sense) {
  const m = /^=?\s*(.+?)\s*の(短縮形|縮約形|短縮語)\]?$/.exec(sense.trim());
  if (m && /^[A-Za-z' ,]+$/.test(m[1])) return m[1].replace(/\s*,\s*/g, ' / ').replace(/\s+/g, ' ').trim();
  return null;
}

export function cleanSense(sense) {
  return sense
    .replace(/《\+[^》]*》/g, '') // grammar patterns
    .replace(/《[^》]*\+[^》]*》/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([,;])\s*/g, '$1')
    .replace(/^[,;\s]+|[,;\s]+$/g, '')
    .trim();
}

export function splitSenses(body) {
  return body
    .split(/\s+\/\s+|\s*\/\s+|\s+\/\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** True when a sense is only a usage note such as "《具体的な場所,位置》". */
export function isNoteOnly(sense) {
  return /^(《[^》]*》\s*)+$/.test(sense.trim());
}

/** EJDict sometimes uses a note-only "sense" as a heading for the next one. */
export function mergeNoteOnly(senses) {
  const out = [];
  let pending = '';
  for (const s of senses) {
    if (isNoteOnly(s)) {
      pending += s;
      continue;
    }
    out.push(pending + s);
    pending = '';
  }
  if (pending) out.push(pending);
  return out;
}

/** Remove notes and hints to look at the plain first meaning. */
function core(sense) {
  let s = sense;
  let prev;
  do {
    prev = s;
    s = s.replace(/《[^《》]*》/g, '').replace(/\([^()]*\)/g, '').replace(/（[^（）]*）/g, '').replace(/\[[^\[\]]*\]/g, '');
  } while (s !== prev);
  s = s.replace(/〈[CU]〉/g, '').replace(/[『』]/g, '');
  return s.trim();
}

/**
 * Candidate parts of speech for one sense, most likely first.
 * Codes: n noun, v verb, a adjective, r adverb, p preposition, c conjunction,
 * o pronoun, d determiner, i interjection, x auxiliary.
 */
export function guessPos(sense) {
  const raw = sense.trim();
  if (/〈[CU]〉/.test(raw)) return ['n'];
  const c = core(raw);
  const startsObj = /^〈[^〉]*〉を/.test(c) || /^…を/.test(c) || /^(\(|（)?…(に|と|から)/.test(raw);
  const first = c
    .replace(/^〈[^〉]*〉/, '')
    .split(/[,;、]/)[0]
    .trim();
  const ending = first.replace(/[!！?？。.…]+$/, '');
  if (!ending) return [];
  if (/(こと|もの|人|者|物|所|時|方|家|器|機|品|語|法|式|性|学|料)$/.test(ending)) return ['n', 'o'];
  if (/(する|させる|される|になる)$/.test(ending)) return ['v'];
  if (startsObj && /[うくぐすつぬぶむる]$/.test(ending)) return ['v'];
  if (/^…/.test(c) && !/[うぐすつぬぶむる]$/.test(ending)) return ['p', 'r', 'a', 'c'];
  if (/[ぁ-ゖ]く$/.test(ending)) return ['r', 'v'];
  if (/[うくぐすつぬぶむる]$/.test(ending)) return /く$/.test(ending) ? ['v', 'r'] : ['v'];
  if (/(な|の|い|的な|らしい|ような)$/.test(ending)) return ['a', 'd', 'o'];
  if (/(に|と|で|て|ように|ずつ|ほど|ぐらい|くらい)$/.test(ending)) return ['r', 'p', 'c'];
  if (/(ので|から|けれども|けれど|が|ならば|なら|とき|時|ように)$/.test(ending)) return ['c', 'r'];
  if (/(よ|ね|わ|おや|まあ|ああ|おい|さあ|ほら)!?$/.test(ending) && ending.length <= 6) return ['i', 'n'];
  return ['n', 'o', 'd'];
}

/**
 * Group senses by part of speech. `allowed` is the set of parts of speech the
 * word is known to have (may be empty when unknown).
 * Returns [[pos, [sense, ...]], ...] in order of first appearance; pos is ''
 * when nothing sensible can be said.
 */
export function groupSenses(senses, allowed, primary = new Map()) {
  const groups = [];
  let prevPos = '';
  for (const sense of mergeNoteOnly(senses)) {
    let cands = guessPos(sense);
    // modal auxiliaries (may, can, must...): grammatical senses contain "…"
    if (allowed.has('x') && /…/.test(sense) && !/〈[CU]〉/.test(sense)) cands = ['x'];
    let pos = '';
    if (allowed.size === 0) {
      pos = cands[0] ?? prevPos;
    } else {
      pos = cands.find((p) => allowed.has(p)) ?? '';
      if (!pos) {
        if (allowed.size === 1) pos = [...allowed][0];
        else if (prevPos && allowed.has(prevPos)) pos = prevPos;
        else pos = cands[0] && ['n', 'v', 'a', 'r'].includes(cands[0]) ? '' : '';
      }
    }
    if (!pos) pos = prevPos;
    prevPos = pos;
    const last = groups.find((g) => g[0] === pos);
    if (last) last[1].push(sense);
    else groups.push([pos, [sense]]);
  }
  // parts of speech the learner list rates as easier come first; ties keep
  // EJDict's order. `primary` maps pos -> level index (0 = A1).
  if (primary.size) {
    const rank = (pos) => primary.get(pos) ?? 100;
    groups.sort((a, b) => rank(a[0]) - rank(b[0]));
  }
  return groups;
}
