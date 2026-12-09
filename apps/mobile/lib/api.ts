// Typed fetch wrapper for the ScentGraph FastAPI backend.
import { supabase } from '@/lib/supabase';
import type {
  Discover,
  FeedPage,
  House,
  HousePage,
  MyStats,
  NoteSummary,
  Page,
  Perfume,
  PerfumeDetail,
  PerfumeQuery,
  PerfumeStatus,
  Profile,
  PublicProfile,
  RankStep,
  UserPerfume,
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

export function getPerfume(id: string) {
  return request<PerfumeDetail>(`/perfumes/${id}`);
}

export function getDiscover() {
  return request<Discover>('/discover');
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

export function getMyPerfumes(status: PerfumeStatus) {
  return request<UserPerfume[]>(`/me/perfumes?status=${status}`);
}

export function addMyPerfume(body: { perfume_id: string; status: PerfumeStatus }) {
  return request<RankStep | UserPerfume>('/me/perfumes', { method: 'POST', body: JSON.stringify(body) });
}

export function removeMyPerfume(perfumeId: string) {
  return request<void>(`/me/perfumes/${perfumeId}`, { method: 'DELETE' });
}

export function updateMyPerfume(perfumeId: string, body: { review: string }) {
  return request<UserPerfume>(`/me/perfumes/${perfumeId}`, { method: 'PATCH', body: JSON.stringify(body) });
}

// --- Ranking ---

export function answerRank(sessionId: string, winnerId: string) {
  return request<RankStep>(`/rank/${sessionId}/answer`, {
    method: 'POST',
    body: JSON.stringify({ winner_id: winnerId }),
  });
}

// --- Users / social ---

export function searchUsers(params: { q: string; limit?: number }) {
  return request<Profile[]>(`/users${query({ q: params.q, limit: params.limit ?? 20 })}`);
}

export function getUser(username: string) {
  return request<PublicProfile>(`/users/${encodeURIComponent(username)}`);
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

// --- Feed ---

export function getFeed(cursor?: string) {
  return request<FeedPage>(`/feed${query({ limit: 25, cursor })}`);
}
