import { t, type Key } from '../i18n';

const KEYS: Record<string, Key> = { '': 'tagNone', unclear: 'tagUnclear', question: 'tagQuestion', memo: 'tagMemo' };

/** "先生に質問", or "Ask the teacher" in all-English mode. */
export const tagLabel = (tag: string): string => t(KEYS[tag] ?? 'tagNone');
