// Mapping between DOM positions and character offsets in the plain text.
// Every rendered token is a <span data-k=index data-s=start>.

export function tokenElement(node: Node | null): HTMLElement | null {
  const el = node && (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element));
  return (el?.closest?.('[data-s]') as HTMLElement | null) ?? null;
}

/** Character offset in the plain text for a DOM point inside the text container. */
export function offsetOf(node: Node, offset: number, container: HTMLElement): number | null {
  if (!container.contains(node)) return null;
  const tok = tokenElement(node);
  if (tok) {
    let pos = Number(tok.dataset.s);
    if (node.nodeType !== Node.TEXT_NODE) {
      // a point between child nodes of the token element
      const children = [...node.childNodes].slice(0, offset);
      for (const ch of children) pos += ch.textContent?.length ?? 0;
      if (node === tok) return pos;
      // node is a segment span inside the token: count text before it
      return pos + textBefore(tok, node);
    }
    return pos + textBefore(tok, node) + offset;
  }
  // A point between blocks or tokens: use the nearest token.
  const el = node.nodeType === Node.TEXT_NODE ? node.parentElement! : (node as Element);
  const child = el.childNodes[offset] as Element | undefined;
  const after = child?.nodeType === Node.ELEMENT_NODE ? (child.querySelector?.('[data-s]') ?? (child.matches?.('[data-s]') ? child : null)) : null;
  if (after) return Number((after as HTMLElement).dataset.s);
  const prev = el.childNodes[offset - 1] as Element | undefined;
  const all = prev?.nodeType === Node.ELEMENT_NODE ? prev.querySelectorAll?.('[data-s]') : null;
  const last = (all && all.length ? all[all.length - 1] : prev?.matches?.('[data-s]') ? prev : null) as HTMLElement | null;
  if (last) return Number(last.dataset.s) + (last.textContent?.length ?? 0);
  return null;
}

function textBefore(root: Node, target: Node): number {
  let n = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let cur = walker.nextNode();
  while (cur && cur !== target && !(target.nodeType !== Node.TEXT_NODE && target.contains(cur))) {
    n += cur.textContent?.length ?? 0;
    cur = walker.nextNode();
  }
  return n;
}

/** Plain-text range of the current selection inside the container. */
export function selectionRange(container: HTMLElement): { start: number; end: number; rect: DOMRect } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) return null;
  const a = offsetOf(range.startContainer, range.startOffset, container);
  const b = offsetOf(range.endContainer, range.endOffset, container);
  if (a === null || b === null || b <= a) return null;
  const rects = range.getClientRects();
  const rect = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
  return { start: a, end: b, rect };
}

/** Elements of the tokens covering [start, end). */
export function tokenElementsIn(container: HTMLElement, start: number, end: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of container.querySelectorAll<HTMLElement>('[data-s]')) {
    const s = Number(el.dataset.s);
    const e = s + (el.textContent?.length ?? 0);
    if (e > start && s < end) out.push(el);
    else if (s >= end) break;
  }
  return out;
}

/** 'smooth' scrolling, unless the device asks for reduced motion. */
export function smooth(): ScrollBehavior {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export function flash(el: Element | null | undefined): void {
  if (!el) return;
  el.classList.remove('flash');
  void (el as HTMLElement).offsetWidth; // restart the animation
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1300);
}
