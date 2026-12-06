export interface Pin {
  id: number; // negative while not yet saved
  text_id: number;
  lemma: string;
  surface: string;
  start: number;
  end: number;
  quote: string;
  meaning: string;
  level: string;
  sentence: string;
  detached: number;
  created_at: number;
}

export interface Comment {
  id: number; // negative while not yet saved
  text_id: number;
  start: number;
  end: number;
  quote: string;
  body: string;
  tag: string;
  detached: number;
  created_at: number;
  updated_at: number;
}

export interface TextData {
  id: number;
  title: string;
  notes_ja: string;
  body: string;
  version: number;
  published: number;
  updated_at: number;
  /** Set when this is someone's own reading: whose it is. */
  owner_id?: number | null;
}
