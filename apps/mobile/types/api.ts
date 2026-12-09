// Hand-written mirrors of the FastAPI response schemas.
// Contract: docs/plan-2026-12-09.md (v2) + docs/plan-2026-12-09b.md "API additions" (v3 Beli).

export interface House {
  id: string;
  name: string;
  slug: string;
  /** Present on /houses and /houses/{slug}; absent when nested in a perfume. */
  perfume_count?: number;
}

export type Concentration = 'EDT' | 'EDP' | 'Parfum' | 'Extrait' | 'Cologne';
export type Gender = 'masculine' | 'feminine' | 'unisex';

/** Sentiment bucket chosen before pairwise ranking. Scores live in bucket ranges: liked 7.0–10, fine 4.0–6.9, disliked 0–3.9. */
export type Sentiment = 'liked' | 'fine' | 'disliked';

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

/** `PerfumeSummary` in the API docs = Perfume. */
export type PerfumeSummary = Perfume;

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

/** One friend's score on a perfume (perfume page "Friends" ring, ≤ 3). */
export interface FriendScore {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  score: number;
}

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
  /** Scores from the users the caller follows. Absent/null for anonymous callers. */
  friends?: {
    avg_score: number | null;
    count: number;
    top: FriendScore[];
  } | null;
  /** ≤ 8, same house excluded. */
  similar: Perfume[];
  /** The signed-in user's relationship to this perfume; null when not listed or anonymous. */
  me: {
    status: PerfumeStatus | null;
    rank_position: number | null;
    score: number | null;
    review: string | null;
    sentiment?: Sentiment | null;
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
  /** Set for tried perfumes; null for wants (and for rows ranked before v3). */
  sentiment?: Sentiment | null;
  created_at: string;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
}

/** `UserSummary` in the API docs = Profile. */
export type UserSummary = Profile;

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

/** /me/stats and /users/{username}/stats. */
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

export type UserStats = MyStats;

export interface Comparison {
  a: Perfume;
  b: Perfume;
}

/**
 * Returned by POST /me/perfumes with status "tried", by POST /rank/{id}/answer, and by
 * PATCH /me/perfumes/{id} when the sentiment changes (re-rank).
 */
export type RankStep =
  | { done: false; session_id: string; next_comparison: Comparison; sentiment?: Sentiment }
  | { done: true; rank_position: number; score: number; sentiment?: Sentiment };

export type RankProgress = RankStep;

/** Body for POST /rank/{session}/answer: pick a winner, or give up and insert at the midpoint. */
export type RankAnswer = { winner_id: string } | { too_tough: true };

export type FeedEventType = 'ranked' | 'wanted' | 'reviewed';

/** Perfume as embedded in feed items: a Perfume plus the flattened `house_name`. */
export interface FeedPerfume extends Perfume {
  house_name?: string | null;
}

export interface FeedEvent {
  id: string;
  user: Profile;
  type: FeedEventType;
  perfume: FeedPerfume | null;
  payload: {
    rank_position?: number;
    score?: number;
    review?: string;
  };
  created_at: string;
  // v3 additions
  likes: number;
  liked_by_me: boolean;
  score: number | null;
  sentiment: Sentiment | null;
  review: string | null;
  /** People who want this perfume. */
  wanted_count: number;
}

export interface FeedPage {
  items: FeedEvent[];
  next_cursor: string | null;
}

// --- v3: recs, leaderboard, featured lists ---

export interface RecsPage {
  items: Perfume[];
}

export type LeaderboardScope = 'friends' | 'everyone';

export interface LeaderboardRow {
  rank: number;
  user: Profile;
  tried_count: number;
}

export interface LeaderboardPage {
  items: LeaderboardRow[];
  /** The caller's own standing (pinned row). */
  me: { rank: number; tried_count: number } | null;
}

export interface FeaturedListSummary {
  slug: string;
  title: string;
  subtitle: string | null;
  perfume_count: number;
  /** How many of the list's perfumes the caller has tried (0 when anonymous). */
  tried_count: number;
  cover_image_url: string | null;
}

export interface FeaturedListsPage {
  items: FeaturedListSummary[];
}

/** Perfume with the caller's status on it (featured list rows). */
export interface PerfumeWithMe extends Perfume {
  me_status: PerfumeStatus | null;
}

export interface FeaturedList {
  slug?: string;
  title: string;
  subtitle: string | null;
  items: PerfumeWithMe[];
}
