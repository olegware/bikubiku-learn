// Copies the two Japanese fonts from node_modules into public/fonts/ and writes
// one stylesheet for them, so the site serves them itself (no font CDN).
// Each font is cut into small pieces by character range; the browser downloads
// only the pieces a page needs. Runs before every build; git-ignored.
//
//   Zen Maru Gothic (500, 700, 900)  the interface
//   Klee One (600)              the teacher's red-pen replies and notes
//
// Both are SIL Open Font License 1.1.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const out = new URL('../public/fonts/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const WANTED = [
  ['@fontsource/zen-maru-gothic', ['500', '700', '900']],
  ['@fontsource/klee-one', ['600']],
];

const rules = [];
for (const [pkg, weights] of WANTED) {
  const dir = path.dirname(require.resolve(`${pkg}/package.json`));
  for (const w of weights) {
    for (const [block] of readFileSync(path.join(dir, `${w}.css`), 'utf8').matchAll(/@font-face\s*\{[^}]*\}/g)) {
      const file = /files\/([\w.-]+\.woff2)/.exec(block)?.[1];
      if (!file || /cyrillic|greek|vietnamese/.test(file)) continue;
      copyFileSync(path.join(dir, 'files', file), new URL(file, out));
      const css = block.replace(/src:[^;]*;/, `src: url(${file}) format('woff2');`).replace(/\s+/g, ' ');
      rules.push({ css, range: /unicode-range:([^;]*)/.exec(css)?.[1] ?? '' });
    }
  }
}
// the same character ranges next to each other compress to about a third
rules.sort((a, b) => (a.range < b.range ? -1 : a.range > b.range ? 1 : 0));
writeFileSync(new URL('fonts.css', out), rules.map((r) => r.css).join('\n') + '\n');
console.log(`copy-fonts: ${rules.length} files -> public/fonts/`);
