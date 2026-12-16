import { useState } from 'preact/hooks';
import type { ResultEntry } from '../dict/lookup';
import { t, formNote, posName } from '../i18n';
import { tx } from '../lang';
import { canSpeak, speak } from './speech';
import { eikenLabel, levelTitle } from '../levels';

// ---- sense markup -------------------------------------------------------
// 『core』 bold · 〈C〉〈U〉 badges · 〈hint〉 muted · 《note》 small label

type Seg = { t: 'text' | 'b' | 'cu' | 'arg' | 'note'; v: string };

export function parseSense(s: string): Seg[] {
  const out: Seg[] = [];
  let i = 0;
  let buf = '';
  const push = (t: Seg['t'], v: string) => {
    if (buf) {
      out.push({ t: 'text', v: buf });
      buf = '';
    }
    if (v) out.push({ t, v });
  };
  while (i < s.length) {
    const ch = s[i];
    if (ch === '『') {
      const j = s.indexOf('』', i + 1);
      if (j > i) {
        push('b', s.slice(i + 1, j));
        i = j + 1;
        continue;
      }
    } else if (ch === '〈') {
      const j = s.indexOf('〉', i + 1);
      if (j > i) {
        const inner = s.slice(i + 1, j);
        if (inner === 'C' || inner === 'U') push('cu', inner);
        else push('arg', `〈${inner.replace(/[『』]/g, '')}〉`);
        i = j + 1;
        continue;
      }
    } else if (ch === '《') {
      let depth = 0;
      let j = i;
      for (; j < s.length; j++) {
        if (s[j] === '《') depth++;
        else if (s[j] === '》' && --depth === 0) break;
      }
      if (j < s.length) {
        push('note', s.slice(i + 1, j).replace(/[『』]/g, '').replace(/》《/g, ' · '));
        i = j + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  push('text', '');
  return out;
}

export function Sense({ text }: { text: string }) {
  return (
    <>
      {parseSense(text).map((seg, i) => {
        switch (seg.t) {
          case 'b':
            return <b key={i}>{seg.v}</b>;
          case 'cu':
            return (
              <span key={i} class="cu" title={seg.v === 'C' ? tx('数えられる名詞', 'countable') : tx('数えられない名詞', 'uncountable')}>
                {seg.v}
              </span>
            );
          case 'arg':
            return (
              <span key={i} class="arg">
                {seg.v}
              </span>
            );
          case 'note':
            return (
              <span key={i} class="note">
                {seg.v}
              </span>
            );
          default:
            return <span key={i}>{seg.v}</span>;
        }
      })}
    </>
  );
}

// ---- icons ----------------------------------------------------------------

export function SpeakerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 6h3l4-3v10l-4-3H2z" fill="currentColor" />
      <path d="M11 5.5c.9.7 1.4 1.6 1.4 2.5s-.5 1.8-1.4 2.5" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" />
    </svg>
  );
}

// ---- entry ----------------------------------------------------------------

export const SENSE_LIMIT = 5;

export function FormNote({ e }: { e: ResultEntry }) {
  if (!e.form) return null;
  return (
    <div class="form-note">{formNote(e.form.surface, e.form.lemma, e.form.form)}</div>
  );
}

/** A CEFR-J level badge; `eiken` also shows the official 英検 correspondence ("英検2級相当"). */
export function Level({ level, eiken = false }: { level?: string; eiken?: boolean }) {
  if (!level) return null;
  const grade = eiken ? eikenLabel(level) : '';
  return (
    <>
      <span class={`lvl lvl-${level[0]}`} title={levelTitle(level)}>
        {level}
      </span>
      {grade && (
        <span class="lvl-eiken" title={levelTitle(level)}>
          {grade}
        </span>
      )}
    </>
  );
}

export function EntryView({
  e,
  compact = false,
  showLinks = true,
  inCard = false,
}: {
  e: ResultEntry;
  compact?: boolean;
  showLinks?: boolean;
  inCard?: boolean;
}) {
  const [more, setMore] = useState(false);
  const variant = e.variants[0];
  const ipa = e.entry.i?.[0];
  let shown = 0;
  const limit = more ? Infinity : compact ? 3 : SENSE_LIMIT;
  const total = e.variants.reduce((n, v) => n + v.s.reduce((m, g) => m + g[1].length, 0), 0);

  return (
    <div class="entry">
      <div class="entry-head">
        {!inCard && (
          <span class="hw" lang="en">
            {e.headword}
          </span>
        )}
        {ipa && <span class="ipa">/{ipa}/</span>}
        {canSpeak() && (
          <button
            type="button"
            class="icon-btn speak"
            title="Listen"
            aria-label={t('listenWord')}
            onClick={(ev) => {
              ev.stopPropagation();
              speak(e.headword);
            }}
          >
            <SpeakerIcon />
          </button>
        )}
        {!inCard && <Level level={e.entry.l} eiken />}
      </div>
      <FormNote e={e} />
      {e.variants.map((v, vi) => (
        <div class="variant" key={vi}>
          {vi > 0 && v.h && (
            <div class="variant-head" lang="en">
              {v.h}
            </div>
          )}
          {v.s.map(([pos, senses], gi) => {
            if (shown >= limit) return null;
            const visible = senses.slice(0, Math.max(0, limit - shown));
            shown += visible.length;
            return (
              <div class="pos-group" key={gi}>
                {pos && posName(pos) && <span class="pos">{posName(pos)}</span>}
                <ol class="senses" lang="ja">
                  {visible.map((s, si) => (
                    <li key={si}>
                      <Sense text={s} />
                    </li>
                  ))}
                </ol>
              </div>
            );
          })}
          {vi === 0 && variant?.j && <div class="source-note">{tx('JMdict より', 'from JMdict')}</div>}
        </div>
      ))}
      {total > limit && !more && (
        <button
          type="button"
          class="link-btn more"
          onClick={(ev) => {
            ev.stopPropagation();
            setMore(true);
          }}
        >
          {tx('もっと見る', 'More')}
        </button>
      )}
      {!compact && e.entry.r && e.entry.r.length > 0 && (
        <div class="related" lang="ja">
          <span class="related-label">{tx('関連', 'Related')}</span>
          {e.entry.r.map(([k, r], i) => (
            <span class="rel" key={i}>
              {k ? (
                <>
                  {k}
                  <span class="reading">（{r}）</span>
                </>
              ) : (
                r
              )}
            </span>
          ))}
        </div>
      )}
      {showLinks && <DictLinks word={e.headword} />}
    </div>
  );
}

export function DictLinks({ word }: { word: string }) {
  const q = encodeURIComponent(word);
  return (
    <div class="dict-links">
      <a href={`https://ejje.weblio.jp/content/${q}`} target="_blank" rel="noopener noreferrer">
        Weblio
      </a>
      <a href={`https://eow.alc.co.jp/search?q=${q}`} target="_blank" rel="noopener noreferrer">
        英辞郎 on the WEB
      </a>
    </div>
  );
}
