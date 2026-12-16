import { useState } from 'preact/hooks';
import { J, jp, L } from '../components/Bi';
import { Pic, type PicName } from '../components/Pic';
import { isTouch } from '../device';
import { T, type Key } from '../i18n';

const STEPS: { title: Key; mouse: Key; touch: Key; demo: 'hover' | 'pin' | 'comment'; pic: PicName }[] = [
  { title: 'tourTitle1', mouse: 'tour1', touch: 'tour1Touch', demo: 'hover', pic: 'hamster-scared' },
  { title: 'tourTitle2', mouse: 'tour2', touch: 'tour2Touch', demo: 'pin', pic: 'hamster' },
  { title: 'tourTitle3', mouse: 'tour3', touch: 'tour3Touch', demo: 'comment', pic: 'hamster-happy' },
];

/** Shown the first time a student opens a text. The hamster peeks over the card and gets braver. */
export function Tour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step + 1 === STEPS.length;
  return (
    <div class="tour" role="dialog" aria-label={T.help.ja}>
      <div class="tour-box">
        <Pic name={s.pic} h={170} class="tour-ham" />
        <div class="tour-card">
          <h2>
            <L k={s.title} inline />
          </h2>
          <TourDemo kind={s.demo} />
          <p class="tour-text">
            <L k={isTouch() ? s.touch : s.mouse} />
          </p>
          <div class="tour-actions">
            <span class="tour-count" aria-label={`3つのうち${step + 1}つ目`}>
              {step + 1}/{STEPS.length}
            </span>
            {!last && (
              <button type="button" class="link-btn btn-quiet" onClick={onDone}>
                <J k="skip" />
              </button>
            )}
            <button type="button" class="btn btn-primary" onClick={() => (last ? onDone() : setStep(step + 1))}>
              <J k={last ? 'done' : 'next'} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Small pictures of the three gestures (introduction, Help, and the empty panels). */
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
            <span class="demo-pos">動詞</span> <b>行く</b>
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
        <div class="demo-word">
          <b lang="en">library</b> {jp('図書館')}
        </div>
      </div>
    );
  }
  return (
    <div class="demo" aria-hidden="true">
      <p class="demo-text">
        <span class="demo-sel">She went to the library.</span>
      </p>
      <span class="demo-btn">コメント</span>
    </div>
  );
}
