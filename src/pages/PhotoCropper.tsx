import { useEffect, useRef, useState } from 'preact/hooks';
import { J, L } from '../components/Bi';
import { t } from '../i18n';
import { WHOLE, type Box, type ScanProgress } from '../ocr/scan';
import { tx } from '../lang';

type Mode = 'draw' | 'move' | 'nw' | 'ne' | 'sw' | 'se';

/** Largest preview drawn on screen, in pixels (the full photo is kept for reading). */
const PREVIEW_MAX = 1400;
/** Selections smaller than this (fraction of the photo) are treated as a tap: whole photo. */
const MIN_BOX = 0.03;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function boxFrom(x1: number, y1: number, x2: number, y2: number): Box {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/**
 * Shows one photo so the student can turn it the right way up and draw a box
 * around the text they want (dragging on the photo draws a new box; the
 * corners and the inside of the box adjust it).
 */
export function PhotoCropper({
  photo,
  index,
  total,
  progress,
  onRotate,
  onRead,
  onSkip,
  onStop,
}: {
  /** The photo, already rotated. */
  photo: HTMLCanvasElement;
  index: number;
  total: number;
  /** Set while the selected part is being read. */
  progress: ScanProgress | null;
  onRotate: (quarterTurns: number) => void;
  onRead: (box: Box) => void;
  onSkip: () => void;
  onStop: () => void;
}) {
  const preview = useRef<HTMLCanvasElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: Mode; x: number; y: number; start: Box } | null>(null);
  const [box, setBox] = useState<Box>(WHOLE);
  const reading = progress !== null;

  // draw a smaller copy of the photo for the screen; start with the whole photo selected
  useEffect(() => {
    const c = preview.current;
    if (!c) return;
    const scale = Math.min(1, PREVIEW_MAX / Math.max(photo.width, photo.height));
    c.width = Math.round(photo.width * scale);
    c.height = Math.round(photo.height * scale);
    c.getContext('2d')?.drawImage(photo, 0, 0, c.width, c.height);
    setBox(WHOLE);
  }, [photo]);

  function point(e: PointerEvent) {
    const r = area.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  }

  function onPointerDown(e: PointerEvent) {
    if (reading || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const p = point(e);
    const handle = (e.target as HTMLElement).dataset?.handle as Mode | undefined;
    const inside = p.x > box.x && p.x < box.x + box.w && p.y > box.y && p.y < box.y + box.h;
    const fullPhoto = box.w > 0.99 && box.h > 0.99;
    // dragging inside a box that covers the whole photo draws a new one
    const mode: Mode = handle ?? (inside && !fullPhoto ? 'move' : 'draw');
    drag.current = { mode, x: p.x, y: p.y, start: box };
    if (mode === 'draw') setBox({ x: p.x, y: p.y, w: 0, h: 0 });
    area.current!.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    const s = d.start;
    switch (d.mode) {
      case 'draw':
        setBox(boxFrom(d.x, d.y, p.x, p.y));
        break;
      case 'move':
        setBox({ ...s, x: clamp(s.x + p.x - d.x, 0, 1 - s.w), y: clamp(s.y + p.y - d.y, 0, 1 - s.h) });
        break;
      case 'nw':
        setBox(boxFrom(s.x + s.w, s.y + s.h, p.x, p.y));
        break;
      case 'ne':
        setBox(boxFrom(s.x, s.y + s.h, p.x, p.y));
        break;
      case 'sw':
        setBox(boxFrom(s.x + s.w, s.y, p.x, p.y));
        break;
      case 'se':
        setBox(boxFrom(s.x, s.y, p.x, p.y));
        break;
    }
  }

  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    setBox((b) => (b.w < MIN_BOX || b.h < MIN_BOX ? WHOLE : b));
  }

  const pct = progress ? Math.round(progress.progress * 100) : 0;

  return (
    <div class="cropper">
      <div class="cropper-head">
        <strong>
          <L k="cropTitle" inline />
        </strong>
        {total > 1 && (
          <span class="muted small">
            {tx(`${total}枚中 ${index + 1}枚目`, `Photo ${index + 1} of ${total}`)}
          </span>
        )}
      </div>
      <p class="field-hint">
        <J k="cropHint" />
      </p>
      <div class="btn-group">
        <button type="button" class="btn btn-small" disabled={reading} onClick={() => onRotate(-1)}>
          <J k="rotateLeft" />
        </button>
        <button type="button" class="btn btn-small" disabled={reading} onClick={() => onRotate(1)}>
          <J k="rotateRight" />
        </button>
        <button type="button" class="btn btn-small" disabled={reading} onClick={() => setBox(WHOLE)}>
          <J k="selectWhole" />
        </button>
      </div>
      <div class="cropper-stage">
        <div
          class={`cropper-area${reading ? ' busy' : ''}`}
          ref={area}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <canvas ref={preview} class="cropper-photo" aria-label={t('cropTitle')} />
          <div
            class="crop-box"
            style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
          >
            {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
              <span key={h} class={`crop-handle crop-${h}`} data-handle={h} />
            ))}
          </div>
        </div>
      </div>
      {progress && (
        <div class="scan-progress" role="status" aria-live="polite">
          <span>{progress.stage === 'preparing' ? t('scanPreparing') : t('scanReading')}</span>
          <progress max={100} value={pct} />
        </div>
      )}
      <div class="btn-group">
        <button type="button" class="btn btn-primary" disabled={reading} onClick={() => onRead(box)}>
          <J k="readThisPart" />
        </button>
        {total > 1 && (
          <button type="button" class="btn" disabled={reading} onClick={onSkip}>
            <J k="skipPhoto" />
          </button>
        )}
        <button type="button" class="link-btn" disabled={reading} onClick={onStop}>
          <J k="stopScanning" />
        </button>
      </div>
    </div>
  );
}
