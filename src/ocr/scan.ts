// Read English text from photos, entirely in the browser (Tesseract.js).
// Nothing is uploaded: the OCR engine and its English data are served from
// our own site under /ocr/ (copied there by scripts/copy-ocr.mjs at build
// time) and cached by the browser after the first use.
import { cleanScannedText } from './clean';

export interface ScanProgress {
  /** Index of the photo being read (0-based). */
  file: number;
  files: number;
  stage: 'preparing' | 'reading';
  /** 0..1 within the current stage */
  progress: number;
}

const OCR_BASE = '/ocr/';
/** Long side of the image given to the OCR engine, in pixels. */
const MAX_SIDE = 2400;
const MIN_SIDE = 1600;

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // the decoded image stays usable after the URL is released
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/**
 * Scale the photo to a size the OCR engine reads well and phones can handle
 * (a 12-megapixel photo is slow and can run out of memory). The browser
 * applies the photo's rotation (EXIF) when drawing it.
 */
async function prepareImage(file: File): Promise<HTMLCanvasElement> {
  const img = await loadImage(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const long = Math.max(w, h);
  const scale = long > MAX_SIDE ? MAX_SIDE / long : long < MIN_SIDE ? Math.min(2, MIN_SIDE / long) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.fillStyle = '#fff'; // transparent screenshots read better on white
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Read each photo in order; returns one cleaned-up text per photo ('' when nothing was found). */
export async function scanImages(files: File[], onProgress: (p: ScanProgress) => void): Promise<string[]> {
  const { createWorker, OEM } = await import('tesseract.js');
  let current = 0;
  let reading = false;
  onProgress({ file: 0, files: files.length, stage: 'preparing', progress: 0 });
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: `${OCR_BASE}worker.min.js`,
    corePath: OCR_BASE,
    langPath: OCR_BASE,
    workerBlobURL: false,
    gzip: true,
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress({ file: current, files: files.length, stage: 'reading', progress: m.progress });
      else if (!reading) onProgress({ file: 0, files: files.length, stage: 'preparing', progress: m.progress });
    },
  });
  try {
    const pages: string[] = [];
    for (let i = 0; i < files.length; i++) {
      current = i;
      reading = true;
      onProgress({ file: i, files: files.length, stage: 'reading', progress: 0 });
      const canvas = await prepareImage(files[i]);
      const { data } = await worker.recognize(canvas);
      pages.push(cleanScannedText(data.text ?? ''));
    }
    return pages;
  } finally {
    await worker.terminate();
  }
}
