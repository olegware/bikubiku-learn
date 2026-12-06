import { describe, expect, it } from 'vitest';
import { cleanScannedText, suggestTitle } from '../src/ocr/clean';

describe('cleanScannedText', () => {
  it('joins the printed lines of a paragraph and keeps paragraphs apart', () => {
    const raw = 'Ken went to the\nlibrary on Monday.\nHe wanted a book.\n\nThe library was\nquiet.\n';
    expect(cleanScannedText(raw)).toBe('Ken went to the library on Monday. He wanted a book.\n\nThe library was quiet.');
  });

  it('rejoins words split by a hyphen at the end of a line', () => {
    expect(cleanScannedText('It was an ex-\nample of good work.')).toBe('It was an example of good work.');
    // a capital after the hyphen is a real hyphenated name: keep the hyphen
    expect(cleanScannedText('the Anglo-\nSaxon kings')).toBe('the Anglo-Saxon kings');
  });

  it('keeps list items on their own lines', () => {
    expect(cleanScannedText('Bring these:\n1. a pen\n2. a notebook')).toBe('Bring these:\n1. a pen\n2. a notebook');
    expect(cleanScannedText('Rules\n• Be kind\n• Listen')).toBe('Rules\n• Be kind\n• Listen');
  });

  it('drops page numbers and stray marks, fixes ligatures and odd spaces', () => {
    const raw = 'The ﬁrst  ofﬁce opened.\n\n12\n\n| —\n\nThe end.';
    expect(cleanScannedText(raw)).toBe('The first office opened.\n\nThe end.');
  });

  it('returns an empty string when there is no text', () => {
    expect(cleanScannedText('')).toBe('');
    expect(cleanScannedText('\n\n 3 \n\n')).toBe('');
  });
});

describe('suggestTitle', () => {
  it('uses a short first line as it is', () => {
    expect(suggestTitle('A Rainy Saturday\n\nIt was raining.')).toBe('A Rainy Saturday');
  });
  it('shortens a long first line to its first words', () => {
    const t = suggestTitle('On Monday morning Ken walked all the way to the big library near the station to find a book.');
    expect(t.endsWith('…')).toBe(true);
    expect(t.length).toBeLessThanOrEqual(51);
    expect(t.startsWith('On Monday morning Ken')).toBe(true);
  });
});
