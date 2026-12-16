import type { ComponentChildren } from 'preact';
import { J, jp } from './Bi';
import { Pic, type PicName } from './Pic';

export function Loading() {
  return (
    <p class="loading" aria-live="polite">
      <J k="loading" />
    </p>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div class="error-box" role="alert">
      <Pic name="face-trouble" h={44} />
      <p>{message}</p>
      {onRetry && (
        <button type="button" class="btn btn-small" onClick={onRetry}>
          <J k="retry" />
        </button>
      )}
    </div>
  );
}

/** What a hamster (or someone else) says. The tail points at whoever is next to it. */
export function Bubble({ ja, en, children, side = 'left' }: { ja: string; en?: string; children?: ComponentChildren; side?: 'left' | 'bottom' }) {
  return (
    <div class={`bubble bubble-${side}`}>
      <p lang="ja">{jp(ja)}</p>
      {en && <p class="en">{en}</p>}
      {children}
    </div>
  );
}

/** An empty list: a picture and one line saying how to fill it. */
export function Empty({ pic, children }: { pic: PicName; children: ComponentChildren }) {
  return (
    <div class="empty-pic">
      <Pic name={pic} h={132} />
      <div>{children}</div>
    </div>
  );
}

/** The sky strip at the top of a page: the title, and someone standing on its edge. */
export function PageHead({ children, pic, aside }: { children: ComponentChildren; pic?: PicName; aside?: ComponentChildren }) {
  return (
    <header class="page-head">
      <div class="page-head-in">
        <h1 class="page-title">{children}</h1>
        {aside}
        {pic && <Pic name={pic} h={104} class="page-head-pic" />}
      </div>
    </header>
  );
}
