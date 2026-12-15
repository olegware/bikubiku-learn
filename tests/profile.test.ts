// Text profiles are counted with the real dictionary (public/dict), so these
// expectations are the CEFR-J / Octanove levels as stored there.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { nodeDict } from './helpers/nodeDict';
import { percents, profileText } from '../src/dict/profile';
import { eikenLabel, levelOf, levelTitle } from '../src/levels';
import { parseText } from '../shared/textformat';

describe('word level labels', () => {
  it('use the MEXT CEFR table for 英検, and nothing for C2', () => {
    expect(eikenLabel('A1')).toBe('英検3級相当');
    expect(eikenLabel('A2')).toBe('英検準2級相当');
    expect(eikenLabel('B1')).toBe('英検2級相当');
    expect(eikenLabel('B2')).toBe('英検準1級相当');
    expect(eikenLabel('C1')).toBe('英検1級相当');
    expect(eikenLabel('C2')).toBe('');
    expect(eikenLabel('')).toBe('');
    expect(levelOf('b2')).toBe('B2');
    expect(levelTitle('B1')).toContain('共通テストの範囲');
    expect(levelTitle('B2')).not.toContain('共通テスト');
  });
});

describe('text profile', () => {
  const p = profileText("Mika went to the library on 3 May. She didn't see the whale, but the carriage was meticulous and ubiquitous.", nodeDict);

  it('counts running words by level, with inflections and contractions under their base word', () => {
    // went -> go, was -> be, didn't -> do: all A1
    expect(p.counts.C2).toBe(1); // meticulous
    expect(p.counts.B1).toBe(2); // whale, carriage
    expect(p.counts.none).toBe(1); // ubiquitous is in neither list
    expect(p.tokens).toBe(p.counts.A1 + p.counts.A2 + p.counts.B1 + p.counts.B2 + p.counts.C1 + p.counts.C2 + p.counts.none);
    expect(p.unlisted.map((u) => u.lemma)).toEqual(['ubiquitous']);
  });

  it('leaves out names and numbers', () => {
    expect(p.names).toBe(1); // Mika
    // went to the library on May She didn't see the whale but the carriage was meticulous and ubiquitous
    expect(p.tokens).toBe(18);
  });

  it('lists the words above B1 hardest first, with meanings', () => {
    expect(p.above).toEqual([expect.objectContaining({ lemma: 'meticulous', level: 'C2', count: 1 })]);
    expect(p.above[0].meaning).not.toBe('');
  });

  it('reports the share of words in the 共通テスト range (A1–B1)', () => {
    expect(p.within).toBeCloseTo(16 / 18, 5); // everything except meticulous (C2) and ubiquitous (no level)
  });

  it('percentages add up to 100', () => {
    const pc = percents(p.counts);
    expect(Object.values(pc).reduce((a, b) => a + b, 0)).toBe(100);
    expect(percents({ A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0, none: 0 }).A1).toBe(0);
  });

  it('profiles the sample lesson text', () => {
    const body = readFileSync(path.join(__dirname, '..', 'scripts', 'data', 'sample-text.md'), 'utf8');
    const s = profileText(parseText(body).plain, nodeDict);
    expect(s.tokens).toBeGreaterThan(250);
    expect(s.names).toBeGreaterThan(5); // Mika, Kenta …
    expect(s.within).toBeGreaterThan(0.9); // a simple graded story
    expect(s.counts.A1).toBeGreaterThan(s.counts.B1);
  });
});
