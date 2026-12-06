// Read English text from photos, entirely in the browser (Tesseract.js).
// Nothing is uploaded: the OCR engine and its English data are served from
// our own site under /ocr/ (copied there by scripts/copy-ocr.mjs at build
// time) and cached by the browser after the first use.
//
// Flow: loadPhoto() -> the student rotates it and boxes the text they want
// (PhotoCropper) -> rotate() + crop() -> Scanner.read().
import type { Worker } from 'tesseract.js';
import { cleanScannedText } from './clean';

export interface ScanProgress {
  stage: 'preparing' | 'reading';
  /** 0..1 within the current stage */
  progress: number;
}

/** A part of the photo, as fractions (0..1) of its width and height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 };

const OCR_BASE = '/ocr/';
/** Long side of a photo after loading, in pixels (12-megapixel photos are slow and can run out of memory on phones). */
const MAX_SIDE = 2400;
/** Small selections are enlarged to at least this long side, so letters are big enough to read. */
const MIN_SIDE = 1600;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('canvas unavailable');
  ctx.fillStyle = '#fff'; // transparent images read better on white
  ctx.fillRect(0, 0, c.width, c.height);
  return [c, ctx];
}

/**
 * Decode a photo and scale it down if it is very large. The browser applies
 * the photo's own rotation information (EXIF) when drawing it; when the phone
 * got that wrong (common when pointing straight down at a page), the student
 * fixes it with the rotate buttons.
 */
export async function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const long = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = long > MAX_SIDE ? MAX_SIDE / long : 1;
    const [c, ctx] = canvas(img.naturalWidth * scale, img.naturalHeight * scale);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Rotate by quarter turns clockwise (0–3). */
export function rotate(src: HTMLCanvasElement, quarterTurns: number): HTMLCanvasElement {
  const q = ((quarterTurns % 4) + 4) % 4;
  if (q === 0) return src;
  const sideways = q % 2 === 1;
  const [c, ctx] = canvas(sideways ? src.height : src.width, sideways ? src.width : src.height);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((q * Math.PI) / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/** Cut out the chosen part, add a white margin, and enlarge it if it is small. */
export function crop(src: HTMLCanvasElement, box: Box): HTMLCanvasElement {
  const sx = Math.round(box.x * src.width);
  const sy = Math.round(box.y * src.height);
  const sw = Math.max(1, Math.round(box.w * src.width));
  const sh = Math.max(1, Math.round(box.h * src.height));
  const long = Math.max(sw, sh);
  const scale = long < MIN_SIDE ? Math.min(3, MIN_SIDE / long) : 1;
  const pad = 24;
  const [c, ctx] = canvas(sw * scale + pad * 2, sh * scale + pad * 2);
  ctx.drawImage(src, sx, sy, sw, sh, pad, pad, sw * scale, sh * scale);
  return c;
}

/** One OCR engine, started in the background and reused for several photos. */
export class Scanner {
  private worker: Promise<Worker> | null = null;
  private busy = false;

  constructor(private onProgress: (p: ScanProgress) => void) {}

  private start(): Promise<Worker> {
    if (!this.worker) {
      this.worker = import('tesseract.js').then(({ createWorker, OEM }) =>
        createWorker('eng', OEM.LSTM_ONLY, {
          workerPath: `${OCR_BASE}worker.min.js`,
          corePath: OCR_BASE,
          langPath: OCR_BASE,
          workerBlobURL: false,
          gzip: true,
          logger: (m) => {
            if (!this.busy) return;
            this.onProgress({ stage: m.status === 'recognizing text' ? 'reading' : 'preparing', progress: m.progress });
          },
        }),
      );
      this.worker.catch(() => {
        this.worker = null; // try again next time
      });
    }
    return this.worker;
  }

  /** Start loading the engine while the student is still choosing the text. */
  warmUp(): void {
    this.start().catch(() => {});
  }

  /** Read the text in an image; returns it cleaned up ('' when nothing was found). */
  async read(image: HTMLCanvasElement): Promise<string> {
    this.busy = true;
    this.onProgress({ stage: 'preparing', progress: 0 });
    try {
      const worker = await this.start();
      this.onProgress({ stage: 'reading', progress: 0 });
      const { data } = await worker.recognize(image);
      return cleanScannedText(data.text ?? '');
    } finally {
      this.busy = false;
    }
  }

  close(): void {
    const w = this.worker;
    this.worker = null;
    w?.then((x) => x.terminate()).catch(() => {});
  }
}
