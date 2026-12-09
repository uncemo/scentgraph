// Typed fetch wrapper for the ScentGraph FastAPI backend.
import { supabase } from '@/lib/supabase';
import type {
  Discover,
  FeaturedList,
  FeaturedListsPage,
  FeedPage,
  House,
  HousePage,
  LeaderboardPage,
  LeaderboardScope,
  MyStats,
  NoteSummary,
  Page,
  Perfume,
  PerfumeDetail,
  PerfumeQuery,
  PerfumeStatus,
  Profile,
  PublicProfile,
  RankAnswer,
  RankStep,
  RecsPage,
  Sentiment,
  UserPerfume,
  UserStats,
} from '@/types/api';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Human message for an error coming out of a query/mutation. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 503) return 'The server is waking up. Try again in a moment.';
    if (e.status === 401) return 'Your session expired. Sign in again.';
    return e.message;
  }
  if (e instanceof TypeError) return 'No connection. Check your network and try again.';
  return e instanceof Error ? e.message : 'Something went wrong.';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${BASE_URL}/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let detail = res.statusText || `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (typeof body?.detail === 'string') detail = body.detail;
    } catch {
      // non-JSON error body; keep statusText
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

function query(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

// --- Perfumes (public) ---

export const PAGE_SIZE = 30;

export function searchPerfumes(params: PerfumeQuery) {
  return request<Page<Perfume>>(
    `/perfumes${query({
      q: params.q,
      house: params.house,
      note: params.note,
      accord: params.accord,
      gender: params.gender,
      concentration: params.concentration,
      year_from: params.year_from,
      year_to: params.year_to,
      sort: params.sort,
      limit: params.limit ?? PAGE_SIZE,
      offset: params.offset ?? 0,
    })}`
  );
}

/** Detail incl. `friends` (scores from people I follow) and `me` (status, score, sentiment). */
export function getPerfume(id: string) {
  return request<PerfumeDetail>(`/perfumes/${id}`);
}

export function getDiscover() {
  return request<Discover>('/discover');
}

// --- Featured lists (computed server-side, cached 5 min) ---

/** Carousel of featured lists with the caller's tried count per list. */
export function getFeaturedLists() {
  return request<FeaturedListsPage>('/lists/featured');
}

/** One featured list (`top-rated`, `trending`, `best-woody`, …, `new-this-year`) with `me_status` per perfume. */
export function getFeaturedList(slug: string) {
  return request<FeaturedList>(`/lists/featured/${encodeURIComponent(slug)}`);
}

// --- Houses / notes ---

export function getHouses(params: { q?: string; limit?: number } = {}) {
  return request<House[]>(`/houses${query({ q: params.q, limit: params.limit ?? 30 })}`);
}

export function getHouse(slug: string, params: Omit<PerfumeQuery, 'house'> = {}) {
  return request<HousePage>(
    `/houses/${encodeURIComponent(slug)}${query({
      sort: params.sort,
      limit: params.limit ?? PAGE_SIZE,
      offset: params.offset ?? 0,
    })}`
  );
}

export function getNotes(params: { q?: string; limit?: number } = {}) {
  return request<NoteSummary[]>(`/notes${query({ q: params.q, limit: params.limit ?? 30 })}`);
}

// --- Me ---

export function getMe() {
  return request<Profile>('/me');
}

export function updateMe(body: { username?: string; display_name?: string; bio?: string; avatar_url?: string }) {
  return request<Profile>('/me', { method: 'PATCH', body: JSON.stringify(body) });
}

export function getMyStats() {
  return request<MyStats>('/me/stats');
}

/** Tried rows carry `sentiment`, `score`, `rank_position` (best first). */
export function getMyPerfumes(status: PerfumeStatus) {
  return request<UserPerfume[]>(`/me/perfumes?status=${status}`);
}

/** Perfumes I have not tried/wanted, scored by overlap with my top 10; top-rated when I have nothing ranked. */
export function getRecs(limit = 20) {
  return request<RecsPage>(`/me/recs${query({ limit })}`);
}

/**
 * Add a perfume. `status: 'tried'` REQUIRES `sentiment` and returns a RankStep (done immediately
 * when the bucket is empty, otherwise a session with the first comparison). `status: 'want'`
 * returns the UserPerfume row.
 */
export function addMyPerfume(body: { perfume_id: string; status: 'want' }): Promise<UserPerfume>;
export function addMyPerfume(body: { perfume_id: string; status: 'tried'; sentiment: Sentiment }): Promise<RankStep>;
export function addMyPerfume(body: { perfume_id: string; status: PerfumeStatus; sentiment?: Sentiment }): Promise<RankStep | UserPerfume>;
export function addMyPerfume(body: { perfume_id: string; status: PerfumeStatus; sentiment?: Sentiment }) {
  return request<RankStep | UserPerfume>('/me/perfumes', { method: 'POST', body: JSON.stringify(body) });
}

export function removeMyPerfume(perfumeId: string) {
  return request<void>(`/me/perfumes/${perfumeId}`, { method: 'DELETE' });
}

/**
 * Edit my row. `{ review }` returns the updated UserPerfume. `{ sentiment }` on a tried perfume
 * removes it from the list and starts a new rank session: the response is a RankStep.
 * Use `isRankStep()` to tell them apart.
 */
export function updateMyPerfume(perfumeId: string, body: { review: string }): Promise<UserPerfume>;
export function updateMyPerfume(perfumeId: string, body: { sentiment: Sentiment; review?: string }): Promise<RankStep>;
export function updateMyPerfume(perfumeId: string, body: { review?: string; sentiment?: Sentiment }): Promise<UserPerfume | RankStep>;
export function updateMyPerfume(perfumeId: string, body: { review?: string; sentiment?: Sentiment }) {
  return request<UserPerfume | RankStep>(`/me/perfumes/${perfumeId}`, { method: 'PATCH', body: JSON.stringify(body) });
}

export function isRankStep(x: RankStep | UserPerfume): x is RankStep {
  return typeof (x as RankStep).done === 'boolean';
}

// --- Ranking ---

/**
 * Answer a comparison. Pass the winner's perfume id, or `{ too_tough: true }` to place the
 * perfume at the midpoint of the current bounds and finish.
 */
export function answerRank(sessionId: string, answer: string | RankAnswer) {
  const body: RankAnswer = typeof answer === 'string' ? { winner_id: answer } : answer;
  return request<RankStep>(`/rank/${sessionId}/answer`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

// --- Users / social ---

export function searchUsers(params: { q: string; limit?: number }) {
  return request<Profile[]>(`/users${query({ q: params.q, limit: params.limit ?? 20 })}`);
}

export function getUser(username: string) {
  return request<PublicProfile>(`/users/${encodeURIComponent(username)}`);
}

/** Public scent profile (same shape as /me/stats). */
export function getUserStats(username: string) {
  return request<UserStats>(`/users/${encodeURIComponent(username)}/stats`);
}

export function getUserPerfumes(username: string, status: PerfumeStatus) {
  return request<UserPerfume[]>(`/users/${encodeURIComponent(username)}/perfumes?status=${status}`);
}

export function followUser(userId: string) {
  return request<void>(`/users/${userId}/follow`, { method: 'POST' });
}

export function unfollowUser(userId: string) {
  return request<void>(`/users/${userId}/follow`, { method: 'DELETE' });
}

export function getFollowers(username: string) {
  return request<Profile[]>(`/users/${encodeURIComponent(username)}/followers`);
}

export function getFollowing(username: string) {
  return request<Profile[]>(`/users/${encodeURIComponent(username)}/following`);
}

/** `friends` = people I follow + me; `everyone` = all users. Rank = 1 + users with more tried perfumes. */
export function getLeaderboard(scope: LeaderboardScope, limit = 50) {
  return request<LeaderboardPage>(`/leaderboard${query({ scope, limit })}`);
}

// --- Feed ---

export function getFeed(cursor?: string) {
  return request<FeedPage>(`/feed${query({ limit: 25, cursor })}`);
}

/** Idempotent; 204. */
export function likeFeedItem(eventId: string) {
  return request<void>(`/feed/${eventId}/like`, { method: 'POST' });
}

/** Idempotent; 204. */
export function unlikeFeedItem(eventId: string) {
  return request<void>(`/feed/${eventId}/like`, { method: 'DELETE' });
}
