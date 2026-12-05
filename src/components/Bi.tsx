import { T, type Key } from '../i18n';

/** Japanese label with a small English sub-label. */
export function L({ k, inline = false }: { k: Key; inline?: boolean }) {
  return (
    <span class={inline ? 'bi bi-inline' : 'bi'}>
      <span class="ja" lang="ja">
        {T[k].ja}
      </span>
      <span class="en" lang="en">
        {T[k].en}
      </span>
    </span>
  );
}
