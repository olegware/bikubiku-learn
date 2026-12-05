import { useEffect, useMemo, useState } from 'preact/hooks';
import { del, get } from '../api';
import { L } from '../components/Bi';
import { ErrorBox, Loading } from '../components/Status';
import { downloadCsv, formatDate } from '../format';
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
    <main class="page page-wide">
      <h1 class="page-title">
        <L k="words" />
      </h1>
      {error && <ErrorBox message={error} />}
      {!rows && !error && <Loading />}
      {rows && rows.length === 0 && (
        <p class="empty">
          <L k="noWords" />
        </p>
      )}
      {rows && rows.length > 0 && (
        <>
          <div class="filters">
            <label class="filter">
              <span lang="ja">並べ方 Sort</span>
              <select value={sort} onChange={(e) => setSort((e.target as HTMLSelectElement).value as typeof sort)}>
                <option value="date">日付順 / By date</option>
                <option value="alpha">ABC順 / A–Z</option>
                <option value="level">レベル順 / By level</option>
              </select>
            </label>
            <label class="filter">
              <span lang="ja">文章 Text</span>
              <select value={textId} onChange={(e) => setTextId(Number((e.target as HTMLSelectElement).value))}>
                <option value={0}>すべての文章 / All texts</option>
                {texts.map(([id, title]) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <div class="filter-actions">
              <button type="button" class="btn" onClick={exportCsv} disabled={shown.length === 0}>
                <L k="exportCsv" inline />
              </button>
              <span class="muted small" lang="ja">
                Quizlet・Anki 用（英語, 日本語, 例文） <span class="en">for Quizlet / Anki</span>
              </span>
            </div>
          </div>
          <p class="muted small">
            {shown.length} <span lang="ja">語</span> <span class="en">words</span>
          </p>
          <ul class="word-list">
            {shown.map((r) => (
              <li key={r.id} class="word-row">
                <div class="word-main">
                  <span class="word-en" lang="en">
                    {r.lemma}
                  </span>
                  {canSpeak() && (
                    <button type="button" class="icon-btn" aria-label={`${r.lemma} の発音`} onClick={() => speak(r.lemma)}>
                      <SpeakerIcon />
                    </button>
                  )}
                  <Level level={r.level} />
                  <span class="word-ja" lang="ja">
                    {r.meaning || '—'}
                  </span>
                </div>
                {r.sentence && (
                  <p class="word-sentence" lang="en">
                    {r.sentence}
                  </p>
                )}
                <div class="word-meta">
                  <a href={`/read/${r.text_id}`}>{r.text_title}</a>
                  <span class="muted">{formatDate(r.created_at)}</span>
                  {r.detached ? <span class="tag">外れた単語</span> : null}
                  <button type="button" class="btn btn-small btn-quiet" onClick={() => unpin(r)}>
                    外す <span class="en">Remove</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
