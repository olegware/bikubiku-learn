-- Generated from server/schema.ts by `npm run gen:migrations`. Do not edit by hand.
CREATE TABLE IF NOT EXISTS text_profiles (
  text_id INTEGER PRIMARY KEY,
  text_version INTEGER NOT NULL,
  dict_version TEXT NOT NULL,
  tokens INTEGER NOT NULL,
  within_b1 REAL NOT NULL,
  above_b1 INTEGER NOT NULL,
  counts TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
