import { describe, expect, it } from 'vitest';
import { lemmaCandidates } from '../src/dict/morph';
import { nodeDict } from './helpers/nodeDict';

// [surface, expected first lemma, expected form code (or '' for the word itself)]
const SAMPLES: [string, string, string][] = [
  // irregular verbs: past
  ['went', 'go', 'past'], ['saw', 'see', 'past'], ['came', 'come', 'past'], ['took', 'take', 'past'],
  ['gave', 'give', 'past'], ['ate', 'eat', 'past'], ['drank', 'drink', 'past'], ['wrote', 'write', 'past'],
  ['spoke', 'speak', 'past'], ['began', 'begin', 'past'], ['knew', 'know', 'past'], ['flew', 'fly', 'past'],
  ['grew', 'grow', 'past'], ['threw', 'throw', 'past'], ['drove', 'drive', 'past'], ['rode', 'ride', 'past'],
  ['swam', 'swim', 'past'], ['sang', 'sing', 'past'], ['ran', 'run', 'past'], ['was', 'be', 'past'],
  ['were', 'be', 'past'], ['did', 'do', 'past'], ['chose', 'choose', 'past'], ['forgot', 'forget', 'past'],
  ['woke', 'wake', 'past'], ['broke', 'break', 'past'], ['stole', 'steal', 'past'], ['wore', 'wear', 'past'],
  // irregular verbs: past participle
  ['gone', 'go', 'pp'], ['seen', 'see', 'pp'], ['taken', 'take', 'pp'], ['given', 'give', 'pp'],
  ['eaten', 'eat', 'pp'], ['written', 'write', 'pp'], ['spoken', 'speak', 'pp'], ['known', 'know', 'pp'],
  ['been', 'be', 'pp'], ['done', 'do', 'pp'], ['broken', 'break', 'pp'], ['forgotten', 'forget', 'pp'],
  ['driven', 'drive', 'pp'], ['chosen', 'choose', 'pp'], ['flown', 'fly', 'pp'], ['shown', 'show', 'pp'],
  // irregular verbs: past = past participle
  ['bought', 'buy', 'pastpp'], ['thought', 'think', 'pastpp'], ['brought', 'bring', 'pastpp'], ['caught', 'catch', 'pastpp'],
  ['taught', 'teach', 'pastpp'], ['made', 'make', 'pastpp'], ['said', 'say', 'pastpp'], ['told', 'tell', 'pastpp'],
  ['sold', 'sell', 'pastpp'], ['heard', 'hear', 'pastpp'], ['kept', 'keep', 'pastpp'], ['slept', 'sleep', 'pastpp'],
  ['met', 'meet', 'pastpp'], ['sent', 'send', 'pastpp'], ['spent', 'spend', 'pastpp'], ['built', 'build', 'pastpp'],
  ['felt', 'feel', 'pastpp'], ['found', 'find', 'pastpp'], ['held', 'hold', 'pastpp'], ['lost', 'lose', 'pastpp'],
  ['paid', 'pay', 'pastpp'], ['stood', 'stand', 'pastpp'], ['understood', 'understand', 'pastpp'], ['won', 'win', 'pastpp'],
  ['left', 'leave', 'pastpp'], ['had', 'have', 'pastpp'], ['sat', 'sit', 'pastpp'], ['led', 'lead', 'pastpp'],
  // regular verbs: -ed
  ['played', 'play', 'pastpp'], ['walked', 'walk', 'pastpp'], ['liked', 'like', 'pastpp'], ['lived', 'live', 'pastpp'],
  ['stopped', 'stop', 'pastpp'], ['planned', 'plan', 'pastpp'], ['studied', 'study', 'pastpp'], ['tried', 'try', 'pastpp'],
  ['cried', 'cry', 'pastpp'], ['opened', 'open', 'pastpp'], ['visited', 'visit', 'pastpp'], ['wanted', 'want', 'pastpp'],
  ['looked', 'look', 'pastpp'], ['decided', 'decide', 'pastpp'], ['arrived', 'arrive', 'pastpp'], ['dropped', 'drop', 'pastpp'],
  ['hoped', 'hope', 'pastpp'], ['carried', 'carry', 'pastpp'], ['enjoyed', 'enjoy', 'pastpp'], ['finished', 'finish', 'pastpp'],
  // -ing
  ['playing', 'play', 'ing'], ['running', 'run', 'ing'], ['making', 'make', 'ing'], ['swimming', 'swim', 'ing'],
  ['lying', 'lie', 'ing'], ['dying', 'die', 'ing'], ['studying', 'study', 'ing'], ['writing', 'write', 'ing'],
  ['sitting', 'sit', 'ing'], ['getting', 'get', 'ing'], ['coming', 'come', 'ing'], ['looking', 'look', 'ing'],
  ['reading', 'read', 'ing'], ['taking', 'take', 'ing'], ['shopping', 'shop', 'ing'], ['beginning', 'begin', 'ing'],
  // plurals
  ['cats', 'cat', 'pl'], ['boxes', 'box', 'pl'], ['cities', 'city', 'pl'], ['children', 'child', 'pl'],
  ['men', 'man', 'pl'], ['women', 'woman', 'pl'], ['feet', 'foot', 'pl'], ['teeth', 'tooth', 'pl'],
  ['mice', 'mouse', 'pl'], ['leaves', 'leaf', 'pl'], ['knives', 'knife', 'pl'], ['wolves', 'wolf', 'pl'],
  ['glasses', 'glass', 'pl'], ['buses', 'bus', 'pl'], ['dishes', 'dish', 'pl'], ['babies', 'baby', 'pl'],
  ['countries', 'country', 'pl'], ['potatoes', 'potato', 'pl'], ['people', 'people', ''], ['students', 'student', 'pl'],
  ['teachers', 'teacher', 'pl'], ['apples', 'apple', 'pl'], ['flowers', 'flower', 'pl'], ['things', 'thing', 'pl'],
  // third person singular (or plural noun, same form)
  ['goes', 'go', 's3'], ['has', 'have', 's3'], ['does', 'do', 's3'], ['is', 'be', 's3'],
  ['wants', 'want', 'pls3'], ['likes', 'like', 's3'], ['watches', 'watch', 'pls3'], ['tries', 'try', 'pls3'],
  ['studies', 'study', 'pls3'], ['makes', 'make', 'pls3'], ['says', 'say', 's3'], ['knows', 'know', 's3'],
  // comparatives and superlatives
  ['bigger', 'big', 'comp'], ['biggest', 'big', 'sup'], ['taller', 'tall', 'comp'], ['tallest', 'tall', 'sup'],
  ['happier', 'happy', 'comp'], ['happiest', 'happy', 'sup'], ['larger', 'large', 'comp'], ['largest', 'large', 'sup'],
  ['better', 'good', 'comp'], ['best', 'good', 'sup'], ['worse', 'bad', 'comp'], ['worst', 'bad', 'sup'],
  ['easier', 'easy', 'comp'], ['earliest', 'early', 'sup'], ['hotter', 'hot', 'comp'], ['nicest', 'nice', 'sup'],
  ['older', 'old', 'comp'], ['faster', 'fast', 'comp'], ['longest', 'long', 'sup'], ['smaller', 'small', 'comp'],
  // words that look inflected but are their own headword first
  ['news', 'news', ''], ['evening', 'evening', ''], ['morning', 'morning', ''], ['during', 'during', ''],
  ['nothing', 'nothing', ''], ['bus', 'bus', ''], ['always', 'always', ''], ['this', 'this', ''],
  ['species', 'species', ''], ['series', 'series', ''], ['ring', 'ring', ''], ['thing', 'thing', ''],
  // plain words
  ['book', 'book', ''], ['dog', 'dog', ''], ['beautiful', 'beautiful', ''], ['quickly', 'quickly', ''],
  ['because', 'because', ''], ['english', 'english', ''], ['school', 'school', ''], ['friend', 'friend', ''],
  ['happy', 'happy', ''], ['library', 'library', ''], ['important', 'important', ''], ['together', 'together', ''],
  ['under', 'under', ''], ['between', 'between', ''], ['the', 'the', ''], ['a', 'a', ''],
  ['and', 'and', ''], ['but', 'but', ''], ['she', 'she', ''], ['they', 'they', ''],
  ['tomorrow', 'tomorrow', ''], ['yesterday', 'yesterday', ''], ['weather', 'weather', ''], ['difficult', 'difficult', ''],
];

describe('lemmatizer on 200 sample words', () => {
  it('has 200 samples', () => {
    expect(SAMPLES.length).toBe(200);
  });

  for (const [surface, lemma, form] of SAMPLES) {
    it(`${surface} -> ${lemma}${form ? ` (${form})` : ''}`, () => {
      const c = lemmaCandidates(surface, nodeDict);
      expect(c.length, `no candidates for ${surface}`).toBeGreaterThan(0);
      expect(c[0].lemma).toBe(lemma);
      expect(c[0].form ?? '').toBe(form);
    });
  }

  it('shows both readings for ambiguous forms (saw: see / saw)', () => {
    const c = lemmaCandidates('saw', nodeDict).map((x) => x.lemma);
    expect(c).toEqual(['see', 'saw']);
  });

  it('shows both readings for left (leave / left)', () => {
    const c = lemmaCandidates('left', nodeDict).map((x) => x.lemma);
    expect(c).toContain('leave');
    expect(c).toContain('left');
  });

  it('does not invent stems from unrelated words (news is not new + s)', () => {
    expect(lemmaCandidates('news', nodeDict).map((x) => x.lemma)).not.toContain('new');
    expect(lemmaCandidates('evening', nodeDict).map((x) => x.lemma)).not.toContain('even');
  });
});
