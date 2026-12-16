import type { ComponentChildren } from 'preact';
import { Parser } from '#budoux-parser';
import { model } from '#budoux-ja';
import { T, type Key } from '../i18n';
import { english } from '../lang';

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

/** Headings, menu items and field labels: Japanese with a small English label (or just the English). */
export function L({ k, inline = false }: { k: Key; inline?: boolean }) {
  if (english()) {
    return (
      <span class={inline ? 'bi bi-inline' : 'bi'}>
        <span class="ja">{lines(T[k].en)}</span>
      </span>
    );
  }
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

/** Buttons and short hints: one language, with the English as a tooltip on the Japanese. */
export function J({ k }: { k: Key }) {
  if (english()) return <span>{lines(T[k].en)}</span>;
  return (
    <span lang="ja" title={T[k].en}>
      {jp(T[k].ja)}
    </span>
  );
}

const lines = (s: string): ComponentChildren =>
  s.split('\n').map((line, n) => (
    <>
      {n > 0 && <br />}
      {line}
    </>
  ));

/** A short text in the current language, with careful line breaks if it is Japanese. */
export function Say({ ja, en }: { ja: string; en: string }) {
  return english() ? <span>{lines(en)}</span> : <span lang="ja">{jp(ja)}</span>;
}
