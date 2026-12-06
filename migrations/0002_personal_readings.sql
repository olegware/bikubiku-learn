-- Generated from server/schema.ts by `npm run gen:migrations`. Do not edit by hand.
CREATE TABLE IF NOT EXISTS text_owners (
  text_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_text_owners_user ON text_owners (user_id, text_id);
