import { describe, expect, it } from 'vitest';
import { tokenize, tokenAt, isNumberLike } from '../src/dict/tokenizer';
import { lookupToken, mainMeaning, type LookupResult } from '../src/dict/lookup';
import { nodeDict } from './helpers/nodeDict';
// @ts-expect-error plain JS module
import { arpabetToIpa } from '../scripts/lib/ipa.mjs';

function at(text: string, word: string, nth = 0): LookupResult | null {
  const tokens = tokenize(text);
  let seen = 0;
  const i = tokens.findIndex((t) => t.word && t.text === word && seen++ === nth);
  if (i < 0) throw new Error(`no token ${word}`);
  return lookupToken(nodeDict, tokens, i);
}

describe('tokenizer', () => {
  it('keeps apostrophes and hyphens inside words', () => {
    const words = tokenize("I don't know the well-known o'clock rule.").filter((t) => t.word).map((t) => t.text);
    expect(words).toEqual(['I', "don't", 'know', 'the', 'well-known', "o'clock", 'rule']);
  });

  it('keeps curly apostrophes', () => {
    expect(tokenize('It’s fine').filter((t) => t.word).map((t) => t.text)).toEqual(['It’s', 'fine']);
  });

  it('records character offsets that cover the whole text', () => {
    const text = 'Hello, world!\n\nNew  paragraph.';
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.text).join('')).toBe(text);
    for (const t of tokens) expect(text.slice(t.start, t.end)).toBe(t.text);
  });

  it('finds the token at an offset', () => {
    const tokens = tokenize('one two three');
    expect(tokens[tokenAt(tokens, 5)].text).toBe('two');
    expect(tokens[tokenAt(tokens, 3)].text).toBe(' ');
  });

  it('does not treat trailing quotes or dashes as part of a word', () => {
    expect(tokenize("students' -- end").filter((t) => t.word).map((t) => t.text)).toEqual(['students', 'end']);
  });

  it('recognises numbers', () => {
    expect(isNumberLike('2026')).toBe(true);
    expect(isNumberLike('3rd')).toBe(true);
    expect(isNumberLike('three')).toBe(false);
  });
});

describe('lookup', () => {
  it('went -> go, past tense, with Japanese meanings', () => {
    const r = at('She went home.', 'went')!;
    expect(r.entries[0].key).toBe('go');
    expect(r.entries[0].form).toEqual({ surface: 'went', lemma: 'go', form: 'past' });
    expect(mainMeaning(r.entries[0].entry)).toBe('行く');
  });

  it('finds the phrase "look up" from "look" in "look up the word"', () => {
    const r = at('Please look up the word.', 'look')!;
    expect(r.entries[0].key).toBe('look up');
    expect(r.entries[0].isPhrase).toBe(true);
    expect(r.entries[1].key).toBe('look'); // the single word follows
    expect('Please look up the word.'.slice(r.start, r.end)).toBe('look up');
  });

  it('lemmatizes the first word of a phrase: "gave up" -> give up', () => {
    const r = at('He gave up smoking.', 'gave')!;
    expect(r.entries[0].key).toBe('give up');
    expect(r.entries[0].form?.form).toBe('past');
  });

  it('prefers the longest phrase: "look forward to"', () => {
    const r = at('I look forward to it.', 'look')!;
    expect(r.entries[0].key).toBe('look forward to');
  });

  it('does not join words across punctuation', () => {
    const r = at('Look, up there!', 'Look')!;
    expect(r.entries[0].key).toBe('look');
  });

  it('matches "one\'s" in phrases: "make up my mind"', () => {
    const r = at('I will make up my mind.', 'make')!;
    expect(r.entries[0].key).toBe("make up one's mind");
  });

  it('is going to -> be going to', () => {
    const r = at('It is going to rain.', 'is')!;
    expect(r.entries[0].key).toBe('be going to');
  });

  it("expands contractions: don't = do not", () => {
    const r = at("I don't know.", "don't")!;
    expect(r.note?.expansion).toBe('do not');
    expect(r.entries.map((e) => e.key)).toContain('do');
  });

  it("expands I'm", () => {
    const r = at("I'm happy.", "I'm")!;
    expect(r.note?.expansion).toBe('I am');
  });

  it("shows is / has / possessive for 's", () => {
    const r = at("The dog's bed is warm.", "dog's")!;
    expect(r.note?.possessive).toBe(true);
    expect(r.note?.expansion).toContain('所有格');
    expect(r.entries[0].key).toBe('dog');
  });

  it('splits unknown hyphenated words', () => {
    const r = at('a blue-green sea', 'blue-green')!;
    expect(r.parts).toBe(true);
    expect(r.entries.map((e) => e.key)).toEqual(['blue', 'green']);
  });

  it('suggests a proper noun for unknown capitalized words', () => {
    expect(at('We met Takeshi there.', 'Takeshi')!.hint).toBe('proper');
  });

  it('says not found for unknown lowercase words', () => {
    expect(at('a zzzqx word', 'zzzqx')!.hint).toBe('notfound');
  });

  it('flags a capitalized common word mid-sentence as a possible name', () => {
    expect(at('I saw Rose yesterday.', 'Rose')!.hint).toBe('proper');
    expect(at('Rose is a flower.', 'Rose')!.hint).toBeUndefined();
  });

  it('does not flag words the dictionary capitalizes', () => {
    expect(at('We study English today.', 'English')!.hint).toBeUndefined();
  });

  it('returns nothing for numbers', () => {
    const tokens = tokenize('in 2026 we');
    expect(lookupToken(nodeDict, tokens, 2)).toBeNull();
  });

  it('includes IPA, level and related Japanese words', () => {
    const r = at('I like English.', 'English')!;
    const e = r.entries[0].entry;
    expect(e.i?.[0]).toBe('ˈɪŋ.ɡlɪʃ');
    expect(e.r?.[0]).toEqual(['英語', 'えいご']);
    expect(at('a book', 'book')!.entries[0].entry.l).toBe('A1');
  });

  it('shows see before saw', () => {
    expect(at('I saw a cat.', 'saw')!.entries.map((e) => e.key)).toEqual(['see', 'saw']);
  });
});

describe('ARPAbet to IPA', () => {
  it.each([
    ['IH1 NG G L IH0 SH', 'ˈɪŋ.ɡlɪʃ'],
    ['G OW1', 'ɡoʊ'],
    ['T AH0 M EY1 T OW2', 'təˈmeɪˌtoʊ'],
    ['B Y UW1 T AH0 F AH0 L', 'ˈbjuː.tə.fəl'],
    ['HH AE1 P IY0', 'ˈhæ.pi'],
    ['W AO1 T ER0', 'ˈwɔː.tɚ'],
    ['S T R IY1 T', 'striːt'],
  ])('%s -> %s', (arpa, ipa) => {
    expect(arpabetToIpa(arpa)).toBe(ipa);
  });
});
