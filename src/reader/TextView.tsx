import { memo } from 'preact/compat';
import type { Ref } from 'preact';
import type { Block, ParsedText } from '../../shared/textformat';
import { type Token, isNumberLike, tokenAt } from '../dict/tokenizer';
import { bionicLength } from './bionic';

/** A highlight drawn by wrapping text in spans: a pin, a comment, or the comment being written. */
export interface Deco {
  start: number;
  end: number;
  kind: 'pin' | 'comment' | 'draft';
  id?: number;
  tag?: string;
}

interface BlockProps {
  block: Block;
  tokens: Token[];
  first: number;
  last: number;
  decos: Deco[];
  dotted: Set<number>;
  dottedKey: string;
  decoKey: string;
  bionic: boolean;
}

function segmentClasses(a: number, b: number, block: Block, decos: Deco[]): { cls: string; pin?: number; comments?: string } {
  const classes: string[] = [];
  const run = block.runs.find((r) => r.start <= a && r.end >= b);
  if (run?.b) classes.push('sb');
  if (run?.i) classes.push('si');
  let pin: number | undefined;
  const cs: Deco[] = [];
  let draft = false;
  for (const d of decos) {
    if (d.start >= b || d.end <= a) continue;
    if (d.kind === 'pin') pin = d.id;
    else if (d.kind === 'comment') cs.push(d);
    else draft = true;
  }
  if (pin !== undefined) classes.push('pin');
  if (cs.length) {
    classes.push('c', `c-${cs[0].tag || 'none'}`);
    if (cs.length > 1) classes.push('c-multi');
  }
  if (draft) classes.push('draft');
  return { cls: classes.join(' '), pin, comments: cs.length ? cs.map((c) => c.id).join(',') : undefined };
}

const BlockView = memo(
  function BlockView({ block, tokens, first, last, decos, dotted, bionic }: BlockProps) {
    const children = [];
    for (let k = first; k <= last; k++) {
      const t = tokens[k];
      const s = Math.max(t.start, block.start);
      const e = Math.min(t.end, block.end);
      if (e <= s) continue;
      // boundaries inside this token
      const cuts = new Set<number>([s, e]);
      // bionic reading: the bold first part of a word is its own segment
      const bioEnd = bionic && t.word && !isNumberLike(t.text) ? Math.min(e, t.start + bionicLength(t.text)) : s;
      if (bioEnd > s && bioEnd < e) cuts.add(bioEnd);
      for (const r of block.runs) {
        if (r.start > s && r.start < e) cuts.add(r.start);
        if (r.end > s && r.end < e) cuts.add(r.end);
      }
      for (const d of decos) {
        if (d.start > s && d.start < e) cuts.add(d.start);
        if (d.end > s && d.end < e) cuts.add(d.end);
      }
      const points = [...cuts].sort((x, y) => x - y);
      const text = t.text;
      const segs = [];
      for (let p = 0; p < points.length - 1; p++) {
        const a = points[p];
        const b = points[p + 1];
        const seg = segmentClasses(a, b, block, decos);
        const { pin, comments } = seg;
        const cls = b <= bioEnd ? (seg.cls ? `${seg.cls} bio` : 'bio') : seg.cls;
        const piece = text.slice(a - t.start, b - t.start);
        segs.push(
          cls ? (
            <span key={a} class={cls} data-p={pin} data-c={comments}>
              {piece}
            </span>
          ) : (
            piece
          ),
        );
      }
      const cls = t.word ? (dotted.has(k) ? 'w dot' : 'w') : 'g';
      children.push(
        <span key={k} class={cls} data-k={k} data-s={s}>
          {segs}
        </span>,
      );
    }
    const Tag = block.type === 'p' ? 'p' : block.type;
    return <Tag class={`blk blk-${block.type}`}>{children}</Tag>;
  },
  (a, b) => a.block === b.block && a.decoKey === b.decoKey && a.dottedKey === b.dottedKey && a.tokens === b.tokens && a.bionic === b.bionic,
);

export function TextView({
  parsed,
  tokens,
  decos,
  dotted,
  containerRef,
  bionic = false,
}: {
  parsed: ParsedText;
  tokens: Token[];
  decos: Deco[];
  dotted: Set<number>;
  containerRef: Ref<HTMLDivElement>;
  bionic?: boolean;
}) {
  return (
    <div class="text" ref={containerRef} lang="en">
      {parsed.blocks.map((block, bi) => {
        const first = Math.max(0, tokenAt(tokens, block.start));
        const lastIdx = tokenAt(tokens, block.end - 1);
        const last = lastIdx < 0 ? tokens.length - 1 : lastIdx;
        const mine = decos.filter((d) => d.start < block.end && d.end > block.start);
        const decoKey = mine.map((d) => `${d.kind}:${d.id}:${d.start}:${d.end}:${d.tag ?? ''}`).join('|');
        let dottedKey = '';
        for (let k = first; k <= last; k++) if (dotted.has(k)) dottedKey += `${k},`;
        return (
          <BlockView
            key={bi}
            block={block}
            tokens={tokens}
            first={first}
            last={last}
            decos={mine}
            dotted={dotted}
            dottedKey={dottedKey}
            decoKey={decoKey}
            bionic={bionic}
          />
        );
      })}
    </div>
  );
}
