import { useState } from 'preact/hooks';
import { L } from './Bi';
import { Level } from '../reader/EntryView';
import { percents, type LevelKey, type TextProfile, type WordUse } from '../dict/profile';
import { eikenLabel, LEVELS } from '../levels';

const KEYS = [...LEVELS, 'none'] as LevelKey[];

/** A bar split by the share of running words at each level, with a legend. */
export function LevelBar({ counts, compact = false }: { counts: Record<LevelKey, number>; compact?: boolean }) {
  const pc = percents(counts);
  return (
    <div class={`level-bar-wrap${compact ? ' compact' : ''}`}>
      <div class="level-bar" role="img" aria-label={KEYS.filter((k) => pc[k]).map((k) => `${k === 'none' ? 'リスト外' : k} ${pc[k]}%`).join(', ')}>
        {KEYS.map((k) => (pc[k] > 0 ? <span key={k} class={`seg-${k}`} style={{ width: `${pc[k]}%` }} title={`${k === 'none' ? 'not in the lists' : k}: ${pc[k]}%`} /> : null))}
      </div>
      {!compact && (
        <div class="level-legend">
          {KEYS.map((k) =>
            counts[k] > 0 ? (
              <span key={k}>
                <i class={`swatch seg-${k}`} />
                {k === 'none' ? (
                  <span lang="ja">
                    リスト外 <span class="en">not listed</span>
                  </span>
                ) : (
                  k
                )}{' '}
                {pc[k]}%
              </span>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** For students in the reader: how hard the words are, and which ones to learn first. */
export function StudentProfile({
  profile,
  saved,
  onJump,
}: {
  profile: TextProfile;
  saved: Set<string>;
  onJump: (offset: number) => void;
}) {
  const [showUnlisted, setShowUnlisted] = useState(false);
  return (
    <div class="profile">
      <LevelBar counts={profile.counts} />
      <p class="profile-line" lang="ja">
        <L k="withinRange" inline /> <b>{pct(profile.within)}</b>
      </p>
      {profile.above.length > 0 && (
        <>
          <h3 class="profile-h">
            <L k="aboveB1Words" inline />（{profile.above.length}）
          </h3>
          <WordList words={profile.above} saved={saved} onJump={onJump} />
        </>
      )}
      {profile.unlisted.length > 0 && (
        <>
          <button type="button" class="btn btn-small btn-quiet" onClick={() => setShowUnlisted(!showUnlisted)} aria-expanded={showUnlisted}>
            <L k="unlistedWords" inline />（{profile.unlisted.length}）
          </button>
          {showUnlisted && <WordList words={profile.unlisted} saved={saved} onJump={onJump} />}
        </>
      )}
      <p class="profile-source">
        <L k="levelSource" />
      </p>
    </div>
  );
}

function WordList({ words, saved, onJump }: { words: WordUse[]; saved: Set<string>; onJump: (offset: number) => void }) {
  return (
    <ul class="profile-words">
      {words.map((w) => (
        <li key={w.lemma}>
          <button type="button" class="profile-word" onClick={() => onJump(w.first)} title="文章の中で見る / Show in the text">
            <span lang="en" class="profile-lemma">
              {w.lemma}
            </span>
            {w.level !== 'none' && <Level level={w.level} />}
            <span class="profile-meaning" lang="ja">
              {w.meaning}
            </span>
            {w.count > 1 && <span class="muted small">×{w.count}</span>}
            {saved.has(w.lemma) && (
              <span class="profile-saved" lang="ja">
                保存済み
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** For the teacher in the text editor (English). */
export function TeacherProfile({ profile, loading }: { profile: TextProfile | null; loading: boolean }) {
  if (!profile) return <p class="muted small">{loading ? 'Counting word levels…' : ''}</p>;
  if (profile.tokens === 0) return <p class="muted small">Type or paste a text to see its word levels.</p>;
  return (
    <div class="profile profile-teacher">
      <LevelBar counts={profile.counts} />
      <p class="profile-line">
        <b>{pct(profile.within)}</b> of the {profile.tokens.toLocaleString()} running words are A1–B1, the vocabulary range the 共通テスト is set at ·{' '}
        <b>{profile.above.length}</b> different word{profile.above.length === 1 ? '' : 's'} above B1 · {profile.unlisted.length} not in the level lists ·{' '}
        {profile.names} name{profile.names === 1 ? '' : 's'} left out
        {loading && <span class="muted"> (updating…)</span>}
      </p>
      {profile.above.length > 0 && (
        <details open={profile.above.length <= 30}>
          <summary>Words above B1 — worth pre-teaching ({profile.above.length})</summary>
          <table class="table profile-table">
            <thead>
              <tr>
                <th>Word</th>
                <th>Level</th>
                <th>英検</th>
                <th>Meaning</th>
                <th class="num">Times</th>
              </tr>
            </thead>
            <tbody>
              {profile.above.map((w) => (
                <tr key={w.lemma}>
                  <td lang="en">{w.lemma}</td>
                  <td>
                    <Level level={w.level} />
                  </td>
                  <td lang="ja" class="small">
                    {eikenLabel(w.level).replace('英検', '') || '—'}
                  </td>
                  <td lang="ja" class="small">
                    {w.meaning}
                  </td>
                  <td class="num">{w.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {profile.unlisted.length > 0 && (
        <details>
          <summary>Not in the level lists ({profile.unlisted.length}) — rare or technical words, abbreviations, missed names</summary>
          <p class="small">
            {profile.unlisted.map((w, i) => (
              <span key={w.lemma}>
                {i > 0 && ', '}
                <span lang="en">{w.lemma}</span>
                {w.count > 1 && <span class="muted"> ×{w.count}</span>}
              </span>
            ))}
          </p>
        </details>
      )}
      <p class="profile-source">
        Counted, not estimated: every word is looked up as in the hover dictionary (inflections under their base word; names and numbers left out). Word
        levels: CEFR-J Wordlist 1.5 (A1–B2) and Octanove (C1–C2). 英検 column: MEXT CEFR table (learner levels, 平成30年). 共通テスト range: 大学入試センター
        問題作成方針 (CEFR A1–B1).
      </p>
    </div>
  );
}
