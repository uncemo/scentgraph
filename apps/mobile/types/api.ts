// Hand-written mirrors of the FastAPI response schemas (contract: docs/plan-2026-12-09.md).

export interface House {
  id: string;
  name: string;
  slug: string;
  /** Present on /houses and /houses/{slug}; absent when nested in a perfume. */
  perfume_count?: number;
}

export type Concentration = 'EDT' | 'EDP' | 'Parfum' | 'Extrait' | 'Cologne';
export type Gender = 'masculine' | 'feminine' | 'unisex';

export interface Perfume {
  id: string;
  name: string;
  house: House;
  year: number | null;
  concentration: Concentration | string | null;
  gender: Gender | null;
  image_url: string | null;
  /** Lowercased main accords, ≤ 8. */
  accords: string[];
  /** Community rating 0–5 from the catalogue, if the dataset has it. */
  rating: number | null;
  rating_count: number | null;
}

/** Offset-paged list. */
export interface Page<T> {
  items: T[];
  total: number;
  next_offset: number | null;
}

export interface Note {
  id: string;
  name: string;
  family: string | null;
}

/** /notes search result. */
export interface NoteSummary extends Note {
  perfume_count: number;
}

export type PerfumeStatus = 'tried' | 'want';

export interface PerfumeDetail extends Perfume {
  description: string | null;
  notes: {
    top: Note[];
    heart: Note[];
    base: Note[];
  };
  stats: {
    tried_count: number;
    want_count: number;
    avg_score: number | null;
  };
  /** ≤ 8, same house excluded. */
  similar: Perfume[];
  /** The signed-in user's relationship to this perfume; null when not listed or anonymous. */
  me: {
    status: PerfumeStatus | null;
    rank_position: number | null;
    score: number | null;
    review: string | null;
  } | null;
}

export interface HousePage {
  house: House;
  perfumes: Page<Perfume>;
}

export interface DiscoverAccordRow {
  accord: string;
  perfumes: Perfume[];
}

export interface Discover {
  trending: Perfume[];
  top_rated: Perfume[];
  new_releases: Perfume[];
  accords: DiscoverAccordRow[];
}

export type PerfumeSort = 'relevance' | 'popular' | 'newest' | 'name';

export interface PerfumeQuery {
  q?: string;
  house?: string;
  note?: string;
  accord?: string;
  gender?: Gender;
  concentration?: string;
  year_from?: number;
  year_to?: number;
  sort?: PerfumeSort;
  limit?: number;
  offset?: number;
}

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

export interface MyStats {
  tried: number;
  want: number;
  followers: number;
  following: number;
  top_accords: { accord: string; count: number }[];
  top_houses: { house: string; count: number }[];
  top_notes: { note: string; count: number }[];
  comparisons: number;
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
