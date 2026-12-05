import { describe, expect, it } from 'vitest';
import { makeAnchor, reanchor, reanchorAll, sentenceAround } from '../shared/anchor';
import { parseText } from '../shared/textformat';

describe('text format', () => {
  it('splits paragraphs on blank lines and strips marks', () => {
    const p = parseText('# Title\n\nFirst **bold** and *it* here.\nSecond line.\n\n\nNext para.');
    expect(p.blocks.map((b) => b.type)).toEqual(['h1', 'p', 'p']);
    expect(p.plain).toBe('Title\n\nFirst bold and it here.\nSecond line.\n\nNext para.');
    const runs = p.blocks[1].runs.map((r) => [p.plain.slice(r.start, r.end), r.b, r.i]);
    expect(runs).toEqual([
      ['First ', false, false],
      ['bold', true, false],
      [' and ', false, false],
      ['it', false, true],
      [' here.\nSecond line.', false, false],
    ]);
  });

  it('keeps lone asterisks and handles CRLF', () => {
    const p = parseText('5 * 3 = 15\r\n\r\nok');
    expect(p.plain).toBe('5 * 3 = 15\n\nok');
  });

  it('supports ## and ### headings and italics inside bold', () => {
    const p = parseText('## Sub\n\n### Small\n\n**a *b* c**');
    expect(p.blocks.map((b) => b.type)).toEqual(['h2', 'h3', 'p']);
    expect(p.blocks[2].runs.map((r) => [r.b, r.i])).toEqual([
      [true, false],
      [true, true],
      [true, false],
    ]);
  });

  it('block offsets point into plain', () => {
    const p = parseText('One.\n\nTwo **x**.');
    for (const b of p.blocks) {
      for (const r of b.runs) expect(r.start >= b.start && r.end <= b.end).toBe(true);
    }
    expect(p.plain.slice(p.blocks[1].start, p.blocks[1].end)).toBe('Two x.');
  });
});

const OLD = 'Ken went to the library. He wanted to look up a word. The library was quiet, and the word was easy.';

function anchorOf(text: string, quote: string, nth = 0) {
  let at = -1;
  for (let i = 0; i <= nth; i++) at = text.indexOf(quote, at + 1);
  return makeAnchor(text, at, at + quote.length);
}

describe('anchoring', () => {
  it('stays put when nothing changed', () => {
    const a = anchorOf(OLD, 'library', 1);
    expect(reanchor(a, OLD)).toMatchObject({ start: a.start, end: a.end });
  });

  it('follows the word when text is inserted before it', () => {
    const a = anchorOf(OLD, 'look up');
    const NEW = 'On Monday, ' + OLD;
    const r = reanchor(a, NEW)!;
    expect(NEW.slice(r.start, r.end)).toBe('look up');
    expect(r.start).toBe(a.start + 'On Monday, '.length);
  });

  it('picks the right occurrence of a repeated word using context', () => {
    const a = anchorOf(OLD, 'library', 1); // "The library was quiet"
    const NEW = OLD.replace('Ken went', 'Yesterday Ken walked');
    const r = reanchor(a, NEW)!;
    expect(NEW.slice(r.start - 4, r.end + 4)).toBe('The library was');
  });

  it('detaches when the quoted text is gone', () => {
    const a = anchorOf(OLD, 'quiet');
    expect(reanchor(a, OLD.replace('quiet', 'silent'))).toBeNull();
  });

  it('detaches a short word whose context changed completely', () => {
    const a = anchorOf(OLD, 'easy');
    const NEW = 'A completely different story about an easy day in a far-away town by the sea, written much later.';
    expect(reanchor(a, NEW)).toBeNull();
  });

  it('re-anchors a whole set after an edit in the middle', () => {
    const items = [
      { id: 1, ...anchorOf(OLD, 'Ken'), detached: 0 },
      { id: 2, ...anchorOf(OLD, 'look up'), detached: 0 },
      { id: 3, ...anchorOf(OLD, 'quiet'), detached: 0 },
      { id: 4, ...anchorOf(OLD, 'easy'), detached: 0 },
    ];
    const NEW = OLD.replace('He wanted to look up a word.', 'He needed to look up two new words for class.').replace('quiet', 'busy');
    const r = reanchorAll(items, OLD, NEW);
    const byId = Object.fromEntries(r.updates.map((u) => [u.id, u]));
    expect(NEW.slice(byId[1].start, byId[1].end)).toBe('Ken');
    expect(NEW.slice(byId[2].start, byId[2].end)).toBe('look up');
    expect(byId[3].detached).toBe(1);
    expect(NEW.slice(byId[4].start, byId[4].end)).toBe('easy');
    expect(r.detached).toBe(1);
  });

  it('finds the sentence around a word', () => {
    const s = sentenceAround(OLD, OLD.indexOf('look'), OLD.indexOf('look') + 4);
    expect(s).toBe('He wanted to look up a word.');
  });
});
