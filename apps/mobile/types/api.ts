// Hand-written mirrors of the FastAPI response schemas.

export interface House {
  id: string;
  name: string;
  slug: string;
}

export type Concentration = 'EDT' | 'EDP' | 'Parfum' | 'Extrait' | 'Cologne';
export type Gender = 'masculine' | 'feminine' | 'unisex';

export interface Perfume {
  id: string;
  name: string;
  house: House;
  year: number | null;
  concentration: Concentration | null;
  gender: Gender | null;
  image_url: string | null;
}

export interface Note {
  id: string;
  name: string;
  family: string | null;
}

export interface PerfumeDetail extends Perfume {
  notes: {
    top: Note[];
    heart: Note[];
    base: Note[];
  };
  stats: {
    tried_count: number;
    avg_score: number | null;
  };
}

export type PerfumeStatus = 'tried' | 'want';

export interface UserPerfume {
  id: string;
  perfume: Perfume;
  status: PerfumeStatus;
  rank_position: number | null;
  score: number | null;
  review: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

export interface PublicProfile extends Profile {
  counts: {
    tried: number;
    want: number;
    followers: number;
    following: number;
  };
  /** Ranked perfumes, best first (API field name: `top`). */
  top: UserPerfume[];
  is_following: boolean;
}

export interface Comparison {
  a: Perfume;
  b: Perfume;
}

/** Returned by POST /me/perfumes with status "tried" and by POST /rank/{id}/answer. */
export type RankStep =
  | { done: false; session_id: string; next_comparison: Comparison }
  | { done: true; rank_position: number; score: number };

export type FeedEventType = 'ranked' | 'wanted' | 'reviewed';

export interface FeedEvent {
  id: string;
  user: Profile;
  type: FeedEventType;
  perfume: Perfume | null;
  payload: {
    rank_position?: number;
    score?: number;
    review?: string;
  };
  created_at: string;
}

export interface FeedPage {
  items: FeedEvent[];
  next_cursor: string | null;
}
