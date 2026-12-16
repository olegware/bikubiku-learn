import { useEffect, useMemo, useState } from 'preact/hooks';
import { del, get } from '../api';
import { J, jp, L, Say } from '../components/Bi';
import { tx } from '../lang';
import { Empty, ErrorBox, Loading, PageHead } from '../components/Status';
import { downloadCsv } from '../format';
import { Level } from '../reader/EntryView';
import { speak, canSpeak } from '../reader/speech';
import { SpeakerIcon } from '../reader/EntryView';

interface WordRow {
  id: number;
  text_id: number;
  lemma: string;
  surface: string;
  start: number;
  meaning: string;
  level: string;
  sentence: string;
  detached: number;
  created_at: number;
  text_title: string;
}

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function MyWords() {
  const [rows, setRows] = useState<WordRow[] | null>(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<'date' | 'alpha' | 'level'>('date');
  const [textId, setTextId] = useState(0);
  // the red sheet students lay over a word list to test themselves
  const [sheet, setSheet] = useState(false);
  const [peeked, setPeeked] = useState<Set<number>>(new Set());

  useEffect(() => {
    get<{ pins: WordRow[] }>('/pins')
      .then((r) => setRows(r.pins))
      .catch((e) => setError(e.message));
  }, []);

  const texts = useMemo(() => {
    const m = new Map<number, string>();
    for (const r of rows ?? []) m.set(r.text_id, r.text_title);
    return [...m];
  }, [rows]);

  const shown = useMemo(() => {
    const list = (rows ?? []).filter((r) => !textId || r.text_id === textId);
    const lv = (r: WordRow) => (r.level ? LEVELS.indexOf(r.level) : 99);
    if (sort === 'alpha') list.sort((a, b) => a.lemma.localeCompare(b.lemma, 'en'));
    else if (sort === 'level') list.sort((a, b) => lv(a) - lv(b) || a.lemma.localeCompare(b.lemma, 'en'));
    else list.sort((a, b) => b.created_at - a.created_at);
    return list;
  }, [rows, sort, textId]);

  async function unpin(r: WordRow) {
    setRows((rs) => rs!.filter((x) => x.id !== r.id));
    try {
      await del(`/pins/${r.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function exportCsv() {
    const title = textId ? texts.find(([id]) => id === textId)?.[1] ?? 'words' : 'all';
    downloadCsv(`My words - ${title}.csv`, shown.map((r) => [r.lemma, r.meaning, r.sentence]));
  }

  return (
    <main>
      <PageHead pic="cat">
        <L k="words" inline />
      </PageHead>
      <div class="page">
        {error && <ErrorBox message={error} />}
        {!rows && !error && <Loading />}
        {rows && rows.length === 0 && (
          <Empty pic="hamster">
            <p>
              <L k="noWords" />
            </p>
            <p class="muted">
              <J k="reviewNoCards" />
            </p>
          </Empty>
        )}
        {rows && rows.length > 0 && (
          <>
            <div class="filters">
              <select value={sort} onChange={(e) => setSort((e.target as HTMLSelectElement).value as typeof sort)} aria-label={tx('並び順', 'Order')}>
                <option value="date">{tx('新しい順', 'Newest first')}</option>
                <option value="alpha">{tx('ABC順', 'A to Z')}</option>
                <option value="level">{tx('やさしい順', 'Easiest first')}</option>
              </select>
              {texts.length > 1 && (
                <select value={textId} onChange={(e) => setTextId(Number((e.target as HTMLSelectElement).value))} aria-label={tx('英文でしぼる', 'From which text')}>
                  <option value={0}>{tx('すべての英文', 'All texts')}</option>
                  {texts.map(([id, title]) => (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  ))}
                </select>
              )}
              <label class="check red-sheet-toggle">
                <input
                  type="checkbox"
                  checked={sheet}
                  onChange={(e) => {
                    setSheet((e.target as HTMLInputElement).checked);
                    setPeeked(new Set());
                  }}
                />
                <J k="redSheet" />
              </label>
            </div>
            <ul class={`word-list${sheet ? ' with-sheet' : ''}`}>
              {shown.map((r) => (
                <li key={r.id} class="word-row">
                  <div class="word-left">
                    <span class="word-en" lang="en">
                      {r.lemma}
                    </span>
                    {canSpeak() && (
                      <button type="button" class="icon-btn" aria-label={tx(`${r.lemma} の発音`, `Hear ${r.lemma}`)} onClick={() => speak(r.lemma)}>
                        <SpeakerIcon />
                      </button>
                    )}
                    <Level level={r.level} />
                  </div>
                  <div class="word-right">
                    {sheet && !peeked.has(r.id) ? (
                      <button type="button" class="word-sheet" onClick={() => setPeeked(new Set(peeked).add(r.id))} aria-label={tx(`${r.lemma} の意味を見る`, `Show what ${r.lemma} means`)}>
                        <span class="word-ja" lang="ja" aria-hidden="true">
                          {r.meaning || ' '}
                        </span>
                      </button>
                    ) : (
                      <span class="word-ja" lang="ja">
                        {r.meaning ? jp(r.meaning) : tx('（辞書にありません）', '(not in the dictionary)')}
                      </span>
                    )}
                    {r.sentence && (
                      <p class="word-sentence" lang="en">
                        {r.sentence}
                      </p>
                    )}
                    <div class="word-meta">
                      <a href={`/read/${r.text_id}`} lang="en">
                        {r.text_title}
                      </a>
                      {r.detached ? <J k="detachedPins" /> : null}
                      <button type="button" class="link-btn" onClick={() => unpin(r)}>
                        <J k="unpin" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p class="word-foot">
              <Say ja={`ぜんぶで${shown.length}語。QuizletやAnkiでも使えます。`} en={`${shown.length} word${shown.length === 1 ? '' : 's'}. You can use them in Quizlet or Anki too.`} />{' '}
              <button type="button" class="link-btn" onClick={exportCsv} disabled={shown.length === 0}>
                <J k="exportCsv" />
              </button>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
