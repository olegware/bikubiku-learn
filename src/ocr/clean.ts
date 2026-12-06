// Turn raw OCR output (one line per printed line, words split by hyphens at
// line ends) into the reader's text format: paragraphs separated by a blank
// line, with the printed lines of a paragraph joined back together.

const LIGATURES: Record<string, string> = {
  'ﬀ': 'ff',
  'ﬁ': 'fi',
  'ﬂ': 'fl',
  'ﬃ': 'ffi',
  'ﬄ': 'ffl',
  'ﬅ': 'st',
  'ﬆ': 'st',
};

/** A line that starts a list item keeps its own line instead of being joined. */
const LIST_ITEM = /^(?:[•●▪◦■□・*\-–—]|\d{1,2}[.)]|\(?[a-zA-Z]\)|\(\d{1,2}\))\s/;

function joinLines(lines: string[]): string {
  let out = '';
  for (const line of lines) {
    if (!out) {
      out = line;
      continue;
    }
    // "exam-" + "ple" -> "example" (a word split at the end of a printed line)
    if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(line)) {
      out = out.slice(0, -1) + line;
    } else if (/[A-Za-z]-$/.test(out) && /^[A-Z]/.test(line)) {
      // "Anglo-" + "Saxon" -> "Anglo-Saxon" (a real hyphen that fell at a line end)
      out += line;
    } else if (LIST_ITEM.test(line)) {
      out += '\n' + line;
    } else {
      out += ' ' + line;
    }
  }
  return out;
}

export function cleanScannedText(raw: string): string {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[ﬀ-ﬆ]/g, (c) => LIGATURES[c] ?? c)
    .replace(/[  -  　]/g, ' ')
    .replace(/[​-‍﻿]/g, '');
  const paragraphs: string[] = [];
  for (const block of text.split(/\n[ \t]*\n/)) {
    const lines = block
      .split('\n')
      .map((l) => l.replace(/[ \t]+/g, ' ').trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) continue;
    const para = joinLines(lines);
    // drop page numbers and stray marks with no letters
    if (/^\d{1,4}$/.test(para) || !/[A-Za-z]/.test(para)) continue;
    paragraphs.push(para);
  }
  return paragraphs.join('\n\n');
}

/** A short title from the start of the text: a heading-like first line, or its first words. */
export function suggestTitle(text: string): string {
  const first = text.trim().split('\n')[0]?.trim() ?? '';
  if (!first) return '';
  if (first.length <= 60) return first.replace(/[.:;,]+$/, '');
  const words = first.split(/\s+/);
  let title = '';
  for (const w of words) {
    if ((title + ' ' + w).trim().length > 50) break;
    title = (title + ' ' + w).trim();
  }
  return (title || first.slice(0, 50)).replace(/[.:;,]+$/, '') + '…';
}
