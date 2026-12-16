import { useState } from 'preact/hooks';
import { J, L } from './Bi';
import { Level } from '../reader/EntryView';
import { percents, type LevelKey, type TextProfile, type WordUse } from '../dict/profile';
import { eikenLabel, LEVELS } from '../levels';
import { tx } from '../lang';

const KEYS = [...LEVELS, 'none'] as LevelKey[];

/** A bar split by the share of running words at each level, with a legend. */
export function LevelBar({ counts, other = tx('その他', 'Other') }: { counts: Record<LevelKey, number>; other?: string }) {
  const pc = percents(counts);
  return (
    <div class="level-bar-wrap">
      <div class="level-bar" role="img" aria-label={KEYS.filter((k) => pc[k]).map((k) => `${k === 'none' ? other : k} ${pc[k]}%`).join(', ')}>
        {KEYS.map((k) => (pc[k] > 0 ? <span key={k} class={`seg-${k}`} style={{ width: `${pc[k]}%` }} title={`${k === 'none' ? other : k}: ${pc[k]}%`} /> : null))}
      </div>
      <div class="level-legend">
        {KEYS.map((k) =>
          pc[k] > 0 ? (
            <span key={k}>
              <i class={`swatch seg-${k}`} />
              {k === 'none' ? other : k}{' '}
              {pc[k]}%
            </span>
          ) : null,
        )}
      </div>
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
        <J k="withinRange" />
        <b>{pct(profile.within)}</b>
      </p>
      {profile.above.length > 0 && (
        <>
          <h3 class="profile-h">
            <L k="aboveB1Words" inline />
          </h3>
          <WordList words={profile.above} saved={saved} onJump={onJump} />
        </>
      )}
      {profile.unlisted.length > 0 && (
        <>
          <button type="button" class="link-btn" onClick={() => setShowUnlisted(!showUnlisted)} aria-expanded={showUnlisted}>
            <J k="unlistedWords" /> {profile.unlisted.length}
          </button>
          {showUnlisted && <WordList words={profile.unlisted} saved={saved} onJump={onJump} />}
        </>
      )}
      <p class="profile-source">
        <J k="levelSource" />
      </p>
    </div>
  );
}

function WordList({ words, saved, onJump }: { words: WordUse[]; saved: Set<string>; onJump: (offset: number) => void }) {
  return (
    <ul class="profile-words">
      {words.map((w) => (
        <li key={w.lemma}>
          <button type="button" class="profile-word" onClick={() => onJump(w.first)} title="Show in the text">
            <span lang="en" class="profile-lemma">
              {w.lemma}
            </span>
            {w.level !== 'none' && <Level level={w.level} />}
            <span class="profile-meaning" lang="ja">
              {w.meaning}
            </span>
            {w.count > 1 && <span class="muted small">×{w.count}</span>}
            {saved.has(w.lemma) && (
              <span class="profile-saved">{tx('保存済み', 'saved')}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** For the teacher in the text editor (English). */
export function TeacherProfile({ profile, loading }: { profile: TextProfile | null; loading: boolean }) {
  if (!profile) return <p class="muted small">{loading ? 'Counting...' : ''}</p>;
  if (profile.tokens === 0) return <p class="muted small">Paste a text above and the levels will appear here.</p>;
  return (
    <div class="profile profile-teacher">
      <LevelBar counts={profile.counts} other="Other" />
      <p class="profile-line">
        This text is {profile.tokens.toLocaleString()} words long. <b>{pct(profile.within)}</b> of them are A1 to B1, the range used for the 共通テスト.
        {profile.names > 0 && ` ${profile.names === 1 ? 'One name is' : `${profile.names} names are`} not counted.`}
      </p>
      {profile.above.length > 0 && (
        <details open={profile.above.length <= 30}>
          <summary>
            {profile.above.length === 1 ? 'One word is' : `${profile.above.length} words are`} above B1
          </summary>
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
                    {eikenLabel(w.level)}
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
          <summary>
            {profile.unlisted.length === 1 ? 'One word is' : `${profile.unlisted.length} words are`} not in the level lists
          </summary>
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
        Levels come from the CEFR-J Wordlist 1.5 (A1 to B2) and Octanove (C1 and C2). The 英検 column follows the 文部科学省 table from 2018, and the 共通テスト
        range is the one published by 大学入試センター.
      </p>
    </div>
  );
}
