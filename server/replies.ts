// The teacher's replies to students' comments.

export const MAX_REPLY_BODY = 2000;

export interface ReplyRow {
  id: number;
  comment_id: number;
  body: string;
  created_at: number;
  updated_at: number;
  seen_at: number | null;
}

export const REPLY_COLUMNS = 'r.id, r.comment_id, r.body, r.created_at, r.updated_at, r.seen_at';

/** Put each comment's replies on it as `replies` (oldest first). */
export function withReplies<T extends { id: number }>(comments: T[], replies: ReplyRow[]): (T & { replies: ReplyRow[] })[] {
  const by = new Map<number, ReplyRow[]>();
  for (const r of replies) {
    const list = by.get(r.comment_id);
    if (list) list.push(r);
    else by.set(r.comment_id, [r]);
  }
  for (const list of by.values()) list.sort((a, b) => a.created_at - b.created_at);
  return comments.map((c) => ({ ...c, replies: by.get(c.id) ?? [] }));
}

/** Load the replies for a list of comments (one query). */
export async function repliesFor(db: D1Database, commentIds: number[]): Promise<ReplyRow[]> {
  if (commentIds.length === 0) return [];
  const { results } = await db
    .prepare(`SELECT ${REPLY_COLUMNS} FROM comment_replies r WHERE r.comment_id IN (SELECT value FROM json_each(?))`)
    .bind(JSON.stringify(commentIds))
    .all<ReplyRow>();
  return results;
}
