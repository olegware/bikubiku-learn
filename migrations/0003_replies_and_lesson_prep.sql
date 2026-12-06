-- Generated from server/schema.ts by `npm run gen:migrations`. Do not edit by hand.
CREATE TABLE IF NOT EXISTS comment_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comment_id INTEGER NOT NULL,
  author_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  seen_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_comment_replies_comment ON comment_replies (comment_id);

CREATE TABLE IF NOT EXISTS lesson_marks (
  user_id INTEGER NOT NULL,
  marked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, marked_at)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS student_notes (
  user_id INTEGER PRIMARY KEY,
  body TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);
