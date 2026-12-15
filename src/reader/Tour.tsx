import { useState } from 'preact/hooks';
import { T, type Key } from '../i18n';

const STEPS: { title: Key; mouse: Key; touch: Key; demo: 'hover' | 'pin' | 'comment' }[] = [
  { title: 'tourTitle1', mouse: 'tour1', touch: 'tour1Touch', demo: 'hover' },
  { title: 'tourTitle2', mouse: 'tour2', touch: 'tour2Touch', demo: 'pin' },
  { title: 'tourTitle3', mouse: 'tour3', touch: 'tour3Touch', demo: 'comment' },
];

/** Phones and tablets: say "tap", not "point with the mouse". */
const isTouch = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export function Tour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const text = T[isTouch() ? s.touch : s.mouse];
  const last = step + 1 === STEPS.length;
  return (
    <div class="tour" role="dialog" aria-label="使い方 / How to use">
      <div class="tour-card">
        <div class="tour-top">
          <span class="tour-dots" aria-label={`${step + 1} / ${STEPS.length}`}>
            {STEPS.map((_, i) => (
              <span key={i} class={i === step ? 'on' : i < step ? 'past' : ''} />
            ))}
          </span>
          <span class="tour-step">
            {step + 1} / {STEPS.length}
          </span>
        </div>
        <h2 class="tour-title">
          <span lang="ja">{T[s.title].ja}</span> <span class="en">{T[s.title].en}</span>
        </h2>
        <TourDemo kind={s.demo} />
        <p class="tour-text" lang="ja">
          {text.ja}
        </p>
        <p class="tour-text-en">{text.en}</p>
        <div class="btn-group tour-actions">
          <button type="button" class="btn btn-quiet btn-small" onClick={onDone}>
            スキップ <span class="en">Skip</span>
          </button>
          <button type="button" class="btn btn-primary" onClick={() => (last ? onDone() : setStep(step + 1))}>
            {last ? (
              <>
                はじめる <span class="en">Start</span>
              </>
            ) : (
              <>
                次へ <span class="en">Next</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Small static illustrations of the three gestures (also used on the Help page and in empty panels). */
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
