// Helpers shared by the instructor's texts and students' own readings.
import { MAX_TEXT_CHARS, parseText } from '../shared/textformat';
import { reanchorAll, type StoredAnnotation } from '../shared/anchor';
import { bad, str } from './util';

/** Validate a text body (formatting marks allowed) and return it unchanged. */
export function textBody(v: unknown): string {
  const text = str(v, 'body', { max: MAX_TEXT_CHARS * 2, min: 1 });
  if (parseText(text).plain.length > MAX_TEXT_CHARS || text.length > MAX_TEXT_CHARS + 10_000) {
    throw bad(`英文が長すぎます。${MAX_TEXT_CHARS.toLocaleString()}文字までにしてください。\nThis text is too long. Please keep it under ${MAX_TEXT_CHARS.toLocaleString()} characters.`, 'too_long');
  }
  return text;
}

export function textTitle(v: unknown): string {
  return str(v, 'title', { max: 200, min: 1 }).trim();
}

/** SQL condition: the text in alias `t` is someone's own reading. */
export const IS_PERSONAL = 'EXISTS (SELECT 1 FROM text_owners o WHERE o.text_id = t.id)';
export const NOT_PERSONAL = `NOT ${IS_PERSONAL}`;

export interface ReanchorSummary {
  kept: number;
  moved: number;
  detached: number;
}

/**
 * When a text's words change, move every pin and comment on it so it stays
 * on its words; ones whose words are gone become "detached" (never deleted).
 * Returns the UPDATE statements to run in the same batch as the text update.
 */
export async function reanchorStatements(
  db: D1Database,
  textId: number,
  oldPlain: string,
  newPlain: string,
  version: number,
): Promise<{ stmts: D1PreparedStatement[]; summary: ReanchorSummary }> {
  const summary: ReanchorSummary = { kept: 0, moved: 0, detached: 0 };
  const stmts: D1PreparedStatement[] = [];
  const [pins, comments] = await db.batch([
    db.prepare('SELECT id, start, "end", quote, prefix, suffix, detached FROM pins WHERE text_id = ?').bind(textId),
    db.prepare('SELECT id, start, "end", quote, prefix, suffix, detached FROM comments WHERE text_id = ?').bind(textId),
  ]);
  for (const [table, rows] of [
    ['pins', pins.results],
    ['comments', comments.results],
  ] as const) {
    const r = reanchorAll(rows as unknown as StoredAnnotation[], oldPlain, newPlain);
    summary.kept += r.kept;
    summary.moved += r.moved;
    summary.detached += r.detached;
    if (r.updates.length === 0) continue;
    const payload = r.updates.map((u) => ({ id: u.id, s: u.start, e: u.end, p: u.prefix, x: u.suffix, d: u.detached }));
    stmts.push(
      db
        .prepare(
          `UPDATE ${table} SET start = json_extract(j.value, '$.s'), "end" = json_extract(j.value, '$.e'),
                  prefix = json_extract(j.value, '$.p'), suffix = json_extract(j.value, '$.x'),
                  detached = json_extract(j.value, '$.d'), text_version = ?2
             FROM json_each(?1) AS j
            WHERE ${table}.id = json_extract(j.value, '$.id')`,
        )
        .bind(JSON.stringify(payload), version),
    );
  }
  return { stmts, summary };
}

/** Statements that delete texts (given by a subquery returning ids) and everything attached to them. */
export function deleteTextsStatements(db: D1Database, idsSql: string, ...binds: unknown[]): D1PreparedStatement[] {
  return [
    db.prepare(`DELETE FROM comment_replies WHERE comment_id IN (SELECT id FROM comments WHERE text_id IN (${idsSql}))`).bind(...binds),
    db.prepare(`DELETE FROM pins WHERE text_id IN (${idsSql})`).bind(...binds),
    db.prepare(`DELETE FROM comments WHERE text_id IN (${idsSql})`).bind(...binds),
    db.prepare(`DELETE FROM reading_state WHERE text_id IN (${idsSql})`).bind(...binds),
    db.prepare(`DELETE FROM text_profiles WHERE text_id IN (${idsSql})`).bind(...binds),
    db.prepare(`DELETE FROM text_classes WHERE text_id IN (${idsSql})`).bind(...binds),
    db.prepare(`DELETE FROM texts WHERE id IN (${idsSql})`).bind(...binds),
  ];
}
