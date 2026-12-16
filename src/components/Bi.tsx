import type { ComponentChildren } from 'preact';
import { Parser } from '#budoux-parser';
import { model } from '#budoux-ja';
import { T, type Key } from '../i18n';

// Japanese has no spaces, so browsers break lines in the middle of words
// (保存で / きます). BudouX finds the phrases and we allow breaks only between them.
const parser = new Parser(model);
const cache = new Map<string, ComponentChildren>();

/** Japanese text that only wraps between phrases. */
export function jp(text: string): ComponentChildren {
  let out = cache.get(text);
  if (!out) {
    out = (
      <span class="jp">
        {text.split('\n').map((line, n) => (
          <>
            {n > 0 && <br />}
            {parser.parse(line).map((p, i) => (
              <>
                {i > 0 && <wbr />}
                {p}
              </>
            ))}
          </>
        ))}
      </span>
    );
    if (cache.size < 400) cache.set(text, out);
  }
  return out;
}

/** Headings, menu items and field labels: Japanese with a small English label. */
export function L({ k, inline = false }: { k: Key; inline?: boolean }) {
  return (
    <span class={inline ? 'bi bi-inline' : 'bi'}>
      <span class="ja" lang="ja">
        {jp(T[k].ja)}
      </span>{' '}
      <span class="en" lang="en">
        {T[k].en}
      </span>
    </span>
  );
}

/** Buttons and short hints: Japanese only, with the English as a tooltip. */
export function J({ k }: { k: Key }) {
  return (
    <span lang="ja" title={T[k].en}>
      {jp(T[k].ja)}
    </span>
  );
}
