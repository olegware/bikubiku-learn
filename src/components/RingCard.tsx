import type { ComponentChildren } from 'preact';

/**
 * A ring flashcard (単語カード): a punched hole near the corner, and a metal ring
 * that goes in through the hole and comes round from behind the card.
 * Coordinates are measured from the card's top left corner.
 */
export function RingCard({ class: cls, children }: { class?: string; children: ComponentChildren }) {
  return (
    <section class={cls ? `ring-card ${cls}` : 'ring-card'}>
      <svg class="card-ring" viewBox="-26 -26 54 54" width="54" height="54" aria-hidden="true">
        <circle class="card-hole" cx="11.14" cy="11.14" r="5.4" />
        <path d="M6.84 14.41A20 20 0 1 0 0 16.77" stroke="#87939a" stroke-width="4.2" />
        <path d="M6.84 14.41A20 20 0 1 0 0 16.77" stroke="#c6cfd3" stroke-width="1.3" />
      </svg>
      {children}
    </section>
  );
}
