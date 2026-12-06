// Copies the photo-to-text engine (Tesseract.js) and its English data from
// node_modules into public/ocr/, so the site serves them itself: nothing is
// fetched from a CDN and no photo leaves the student's device. Runs before
// every build (`npm run build`); public/ocr/ is git-ignored.
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const out = new URL('../public/ocr/', import.meta.url);
mkdirSync(out, { recursive: true });

const jsDir = path.dirname(require.resolve('tesseract.js/package.json'));
const coreDir = path.dirname(require.resolve('tesseract.js-core/package.json'));
const engDir = path.dirname(require.resolve('@tesseract.js-data/eng/package.json'));

const files = [
  [path.join(jsDir, 'dist', 'worker.min.js'), 'worker.min.js'],
  // the browser picks one of these three, depending on what it supports
  [path.join(coreDir, 'tesseract-core-lstm.wasm.js'), 'tesseract-core-lstm.wasm.js'],
  [path.join(coreDir, 'tesseract-core-simd-lstm.wasm.js'), 'tesseract-core-simd-lstm.wasm.js'],
  [path.join(coreDir, 'tesseract-core-relaxedsimd-lstm.wasm.js'), 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  // English, "best (integer)" model: accurate and about 3 MB
  [path.join(engDir, '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata.gz'],
];

for (const [from, name] of files) {
  if (!existsSync(from)) throw new Error(`copy-ocr: missing ${from}. Run npm install.`);
  copyFileSync(from, new URL(name, out));
}
console.log(`copy-ocr: ${files.length} files -> public/ocr/`);
