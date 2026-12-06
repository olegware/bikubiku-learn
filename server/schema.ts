// Database schema. This file is the single source of truth:
// `npm run gen:migrations` writes the same SQL to migrations/*.sql for people
// who prefer `wrangler d1 migrations apply`. The API applies these itself on
// the first request after a deploy (see ensureSchema in db.ts), so the
// teacher never has to run database commands.
//
// Every statement must be idempotent (IF NOT EXISTS), because two requests
// may start migrating at the same moment.

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'init',
    sql: `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('student', 'instructor')),
  password_hash TEXT,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS class_members (
  class_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  PRIMARY KEY (class_id, user_id)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_class_members_user ON class_members (user_id, class_id);

CREATE TABLE IF NOT EXISTS texts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  notes_ja TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  published INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS text_classes (
  text_id INTEGER NOT NULL,
  class_id INTEGER NOT NULL,
  PRIMARY KEY (text_id, class_id)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_text_classes_class ON text_classes (class_id, text_id);

CREATE TABLE IF NOT EXISTS pins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  text_id INTEGER NOT NULL,
  lemma TEXT NOT NULL,
  surface TEXT NOT NULL,
  start INTEGER NOT NULL,
  "end" INTEGER NOT NULL,
  quote TEXT NOT NULL,
  prefix TEXT NOT NULL DEFAULT '',
  suffix TEXT NOT NULL DEFAULT '',
  text_version INTEGER NOT NULL,
  meaning TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  sentence TEXT NOT NULL DEFAULT '',
  detached INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pins_user_text ON pins (user_id, text_id);
CREATE INDEX IF NOT EXISTS idx_pins_text ON pins (text_id, lemma);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  text_id INTEGER NOT NULL,
  start INTEGER NOT NULL,
  "end" INTEGER NOT NULL,
  quote TEXT NOT NULL,
  prefix TEXT NOT NULL DEFAULT '',
  suffix TEXT NOT NULL DEFAULT '',
  text_version INTEGER NOT NULL,
  body TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT '',
  detached INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_user_text ON comments (user_id, text_id);
CREATE INDEX IF NOT EXISTS idx_comments_text ON comments (text_id);
CREATE INDEX IF NOT EXISTS idx_comments_tag ON comments (tag, created_at);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS reading_state (
  user_id INTEGER NOT NULL,
  text_id INTEGER NOT NULL,
  first_opened_at INTEGER NOT NULL,
  last_opened_at INTEGER NOT NULL,
  scroll_pos INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, text_id)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS idx_reading_state_text ON reading_state (text_id);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER PRIMARY KEY,
  settings_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
) WITHOUT ROWID;
`,
  },
  {
    // "My readings": texts a user added for themselves. The text itself is a
    // normal row in `texts` (so the reader, pins and comments work unchanged);
    // this table marks it as personal and says whose it is. A separate table
    // (not a new column) keeps the migration idempotent.
    version: 2,
    name: 'personal_readings',
    sql: `
CREATE TABLE IF NOT EXISTS text_owners (
  text_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_text_owners_user ON text_owners (user_id, text_id);
`,
  },
  {
    // The teacher's replies to students' comments (seen_at: when the student
    // first saw it), "lesson done" marks that start a new lesson-prep period,
    // and the teacher's private notes about each student.
    version: 3,
    name: 'replies_and_lesson_prep',
    sql: `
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
`,
  },
];

/** Split a migration into single statements (no semicolons inside our SQL strings). */
export function splitStatements(sql: string): string[] {
  return sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
