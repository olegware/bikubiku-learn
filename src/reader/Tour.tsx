import { useState } from 'preact/hooks';
import { T, type Key } from '../i18n';

const STEPS: { key: Key; demo: 'hover' | 'pin' | 'comment' }[] = [
  { key: 'tour1', demo: 'hover' },
  { key: 'tour2', demo: 'pin' },
  { key: 'tour3', demo: 'comment' },
];

export function Tour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  return (
    <div class="tour" role="dialog" aria-label="使い方 / How to use">
      <div class="tour-card">
        <div class="tour-step">
          {step + 1} / {STEPS.length}
        </div>
        <TourDemo kind={s.demo} />
        <p class="tour-text" lang="ja">
          {T[s.key].ja}
        </p>
        <p class="tour-text-en">{T[s.key].en}</p>
        <div class="btn-group tour-actions">
          <button type="button" class="btn btn-quiet btn-small" onClick={onDone}>
            スキップ <span class="en">Skip</span>
          </button>
          <button type="button" class="btn btn-primary btn-small" onClick={() => (step + 1 < STEPS.length ? setStep(step + 1) : onDone())}>
            {step + 1 < STEPS.length ? (
              <>
                次へ <span class="en">Next</span>
              </>
            ) : (
              <>
                はじめる <span class="en">Start</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small static illustrations of the three gestures (also used on the Help page). */
export function TourDemo({ kind }: { kind: 'hover' | 'pin' | 'comment' }) {
  if (kind === 'hover') {
    return (
      <div class="demo" aria-hidden="true">
        <p class="demo-text">
          She <span class="demo-hv">went</span> to the library.
        </p>
        <div class="demo-popup">
          <span class="demo-hw">go</span> <span class="demo-ipa">/ɡoʊ/</span>
          <div class="demo-form">went → go の過去形</div>
          <div>
            <span class="demo-pos">動詞</span> <b>行く</b>, 進む
          </div>
        </div>
      </div>
    );
  }
  if (kind === 'pin') {
    return (
      <div class="demo" aria-hidden="true">
        <p class="demo-text">
          She went to the <span class="demo-pin">library</span>.
        </p>
        <div class="demo-panel">
          <span class="demo-panel-title">単語</span>
          <div class="demo-card">
            <b>library</b> <span class="lvl lvl-A">A1</span> 図書館
          </div>
        </div>
      </div>
    );
  }
  return (
    <div class="demo" aria-hidden="true">
      <p class="demo-text">
        <span class="demo-sel">She went to the library.</span> Then she read.
      </p>
      <span class="demo-btn">コメント</span>
    </div>
  );
}
