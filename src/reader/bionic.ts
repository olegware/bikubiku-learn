// "Bionic reading": bold the first part of each word as a fixation point.
// Offered as a personal preference — a 2024 peer-reviewed study (Acta
// Psychologica) found no gain in reading speed or comprehension — so the
// split only changes how a word looks, never its text or offsets.

/** How many leading characters of a word to bold. */
export function bionicLength(word: string): number {
  const n = word.length;
  if (n <= 3) return 1;
  if (n === 4) return 2;
  return Math.ceil(n * 0.4);
}
