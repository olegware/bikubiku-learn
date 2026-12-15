// Count a text's word-level profile in the browser (loading the dictionary
// files it needs first), and store the summary so lists can show it.
import { useEffect, useState } from 'preact/hooks';
import { put } from '../api';
import { browserDict, dictVersion, prefetchText } from './store';
import { tokenize } from './tokenizer';
import { profileText, type TextProfile } from './profile';

export function useTextProfile(plain: string | null, delay = 0): { profile: TextProfile | null; loading: boolean } {
  const [profile, setProfile] = useState<TextProfile | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (plain === null) return;
    let live = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const words = tokenize(plain)
          .filter((t) => t.word)
          .map((t) => t.text);
        await prefetchText(words);
        if (live) setProfile(profileText(plain, browserDict));
      } catch {
        if (live) setProfile(null);
      } finally {
        if (live) setLoading(false);
      }
    }, delay);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [plain]);
  return { profile, loading };
}

/** Store the summary for lists (instructor: any text; students: their own readings). */
export function saveProfile(textId: number, textVersion: number, p: TextProfile): Promise<unknown> {
  return put(`/texts/${textId}/profile`, {
    text_version: textVersion,
    dict_version: dictVersion(),
    tokens: p.tokens,
    within_b1: p.within,
    above_b1: p.above.length,
    counts: p.counts,
  }).catch(() => {
    /* a stale or refused save is harmless; it is counted again next time */
  });
}

/** Count a text and store its summary, unless the stored one is already current. */
export async function countAndSave(
  textId: number,
  textVersion: number,
  plain: string,
  stored?: { text_version?: number | null; dict_version?: string | null },
): Promise<void> {
  try {
    const words = tokenize(plain)
      .filter((t) => t.word)
      .map((t) => t.text);
    await prefetchText(words); // also loads the dictionary version
    if (stored && !profileOutdated(textVersion, stored.text_version, stored.dict_version)) return;
    await saveProfile(textId, textVersion, profileText(plain, browserDict));
  } catch {
    /* counted again next time */
  }
}

/** True when the stored summary is missing or was counted from another text or dictionary version. */
export function profileOutdated(textVersion: number, storedTextVersion: number | null | undefined, storedDict: string | null | undefined): boolean {
  return storedTextVersion !== textVersion || !storedDict || storedDict !== dictVersion();
}
