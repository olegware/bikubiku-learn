// Light formatting for teacher texts:
//   blank line  -> new paragraph
//   "# Title"   -> heading ("##" and "###" give smaller headings)
//   **bold**, *italic*
// Single line breaks inside a paragraph are kept.
//
// All positions (pins, comments, reading position) are character offsets
// into `plain`: the text with the formatting marks removed and blocks joined
// by a blank line. Server and browser both use this parser, so offsets agree.

export interface Run {
  start: number; // offset in plain
  end: number;
  b: boolean;
  i: boolean;
}

export type BlockType = 'p' | 'h1' | 'h2' | 'h3';

export interface Block {
  type: BlockType;
  start: number;
  end: number;
  runs: Run[];
}

export interface ParsedText {
  plain: string;
  blocks: Block[];
}

export const MAX_TEXT_CHARS = 50_000;

interface Piece {
  text: string;
  b: boolean;
  i: boolean;
}

function parseInline(src: string, b: boolean, i: boolean, out: Piece[]): void {
  let pos = 0;
  while (pos < src.length) {
    const star = src.indexOf('*', pos);
    if (star < 0) break;
    if (src.startsWith('**', star)) {
      const close = src.indexOf('**', star + 2);
      if (close > star + 2) {
        if (star > pos) out.push({ text: src.slice(pos, star), b, i });
        parseInline(src.slice(star + 2, close), true, i, out);
        pos = close + 2;
        continue;
      }
      // unmatched "**": keep literally
      out.push({ text: src.slice(pos, star + 2), b, i });
      pos = star + 2;
      continue;
    }
    // single *: italic if it hugs non-space text on both sides
    const next = src[star + 1];
    if (next && !/\s/.test(next)) {
      let close = star + 1;
      let found = -1;
      while ((close = src.indexOf('*', close + 1)) >= 0) {
        if (src[close + 1] === '*') {
          close += 1;
          continue;
        }
        if (!/\s/.test(src[close - 1])) {
          found = close;
          break;
        }
      }
      if (found > star + 1) {
        if (star > pos) out.push({ text: src.slice(pos, star), b, i });
        parseInline(src.slice(star + 1, found), b, true, out);
        pos = found + 1;
        continue;
      }
    }
    out.push({ text: src.slice(pos, star + 1), b, i });
    pos = star + 1;
  }
  if (pos < src.length) out.push({ text: src.slice(pos), b, i });
}

export function normalizeBody(body: string): string {
  return body.replace(/\r\n?/g, '\n').replace(/ /g, ' ');
}

export function parseText(body: string): ParsedText {
  const src = normalizeBody(body);
  const chunks: { type: BlockType; text: string }[] = [];
  for (const raw of src.split(/\n[ \t]*\n/)) {
    const lines = raw
      .split('\n')
      .map((l) => l.replace(/[ \t]+$/, ''))
      .filter((l, idx, arr) => !(l.trim() === '' && (idx === 0 || idx === arr.length - 1)));
    if (lines.length === 0 || lines.every((l) => l.trim() === '')) continue;
    const m = /^(#{1,3})\s+(.*)$/.exec(lines[0].trim());
    if (m) {
      chunks.push({ type: `h${m[1].length}` as BlockType, text: m[2].trim() });
      const rest = lines.slice(1).join('\n').trim();
      if (rest) chunks.push({ type: 'p', text: rest });
    } else {
      chunks.push({ type: 'p', text: lines.join('\n').trim() });
    }
  }

  let plain = '';
  const blocks: Block[] = [];
  for (const chunk of chunks) {
    if (blocks.length > 0) plain += '\n\n';
    const pieces: Piece[] = [];
    parseInline(chunk.text, false, false, pieces);
    const start = plain.length;
    const runs: Run[] = [];
    for (const p of pieces) {
      if (!p.text) continue;
      const last = runs[runs.length - 1];
      if (last && last.b === p.b && last.i === p.i) {
        last.end += p.text.length;
      } else {
        runs.push({ start: plain.length, end: plain.length + p.text.length, b: p.b, i: p.i });
      }
      plain += p.text;
    }
    if (plain.length === start) {
      // a block that was only formatting marks
      if (blocks.length > 0) plain = plain.slice(0, -2);
      continue;
    }
    blocks.push({ type: chunk.type, start, end: plain.length, runs });
  }
  return { plain, blocks };
}
