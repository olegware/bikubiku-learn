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

/** The teacher's reply to a student's comment. */
export interface Reply {
  id: number;
  comment_id: number;
  body: string;
  created_at: number;
  updated_at: number;
  /** When the student first saw it; null = new. */
  seen_at: number | null;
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
  replies?: Reply[];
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
  /** What the stored word-level summary was counted from. */
  profile_text_version?: number | null;
  profile_dict_version?: string | null;
}
