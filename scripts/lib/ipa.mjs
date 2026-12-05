// ARPAbet (CMU Pronouncing Dictionary) -> IPA, American English, in the
// style of Japanese learner dictionaries: stress marks before the stressed
// syllable, "." between other syllables, long vowels marked with ː.

const VOWELS = {
  AA: 'ɑː',
  AE: 'æ',
  AH: 'ʌ', // stressed; unstressed AH0 -> ə
  AO: 'ɔː',
  AW: 'aʊ',
  AY: 'aɪ',
  EH: 'e',
  ER: 'ɝː', // stressed; unstressed ER0 -> ɚ
  EY: 'eɪ',
  IH: 'ɪ',
  IY: 'iː', // unstressed IY0 -> i
  OW: 'oʊ',
  OY: 'ɔɪ',
  UH: 'ʊ',
  UW: 'uː', // unstressed UW0 -> u
};

const CONSONANTS = {
  B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k', L: 'l',
  M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'r', S: 's', SH: 'ʃ', T: 't', TH: 'θ', V: 'v',
  W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ',
};

// Legal English syllable onsets (maximal onset principle).
const ONSETS = new Set(
  [
    ...Object.keys(CONSONANTS).filter((c) => c !== 'NG').map((c) => c),
    'P R', 'P L', 'B R', 'B L', 'T R', 'D R', 'K R', 'K L', 'G R', 'G L', 'F R', 'F L',
    'TH R', 'SH R', 'S P', 'S T', 'S K', 'S M', 'S N', 'S L', 'S W', 'S F',
    'P Y', 'B Y', 'F Y', 'V Y', 'M Y', 'K Y', 'HH Y', 'G Y',
    'K W', 'G W', 'T W', 'D W', 'TH W',
    'S P R', 'S T R', 'S K R', 'S P L', 'S K W', 'S K Y', 'S P Y',
  ],
);

function isVowel(p) {
  return /\d$/.test(p);
}

/** "IH1 NG G L IH0 SH" -> "ˈɪŋ.ɡlɪʃ" */
export function arpabetToIpa(arpabet) {
  const phones = arpabet.trim().split(/\s+/).filter((p) => !p.startsWith('#'));
  const vowelIdx = phones.map((p, i) => (isVowel(p) ? i : -1)).filter((i) => i >= 0);
  if (vowelIdx.length === 0) return phones.map((p) => CONSONANTS[p] ?? '').join('');

  // syllable start positions
  const starts = [0];
  for (let v = 1; v < vowelIdx.length; v++) {
    const prev = vowelIdx[v - 1];
    const cur = vowelIdx[v];
    const cluster = phones.slice(prev + 1, cur);
    let onsetLen = 0;
    for (let k = cluster.length; k >= 1; k--) {
      if (ONSETS.has(cluster.slice(cluster.length - k).join(' '))) {
        onsetLen = k;
        break;
      }
    }
    starts.push(cur - onsetLen);
  }

  const syllables = starts.map((s, i) => phones.slice(s, starts[i + 1] ?? phones.length));
  const multi = syllables.length > 1;
  let out = '';
  syllables.forEach((syl, i) => {
    const vowel = syl.find(isVowel);
    const stress = vowel ? vowel.slice(-1) : '0';
    let mark = '';
    if (multi && stress === '1') mark = 'ˈ';
    else if (multi && stress === '2') mark = 'ˌ';
    else if (i > 0) mark = '.';
    out += mark;
    for (const p of syl) {
      if (isVowel(p)) {
        const base = p.slice(0, -1);
        const s = p.slice(-1);
        if (s === '0' && base === 'AH') out += 'ə';
        else if (s === '0' && base === 'ER') out += 'ɚ';
        else if (s === '0' && base === 'IY') out += 'i';
        else if (s === '0' && base === 'UW') out += 'u';
        else out += VOWELS[base] ?? '';
      } else {
        out += CONSONANTS[p] ?? '';
      }
    }
  });
  return out;
}
