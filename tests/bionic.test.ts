import { describe, expect, it } from 'vitest';
import { bionicLength } from '../src/reader/bionic';

describe('bionic reading', () => {
  it('bolds about the first 40% of a word, at least one letter', () => {
    expect(['a', 'an', 'the'].map(bionicLength)).toEqual([1, 1, 1]);
    expect(bionicLength('time')).toBe(2);
    expect(bionicLength('words')).toBe(2); // ceil(5 × 0.4)
    expect(bionicLength('library')).toBe(3); // ceil(7 × 0.4)
    expect(bionicLength('comprehension')).toBe(6); // ceil(13 × 0.4)
  });
  it('never bolds a whole word longer than one letter', () => {
    for (const w of ['it', 'cat', 'tree', 'apple', 'banana']) expect(bionicLength(w)).toBeLessThan(w.length);
  });
});
