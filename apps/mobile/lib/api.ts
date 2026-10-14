// Typed fetch wrapper for the ScentGraph FastAPI backend.
import { supabase } from '@/lib/supabase';
import type {
  FeedPage,
  Perfume,
  PerfumeDetail,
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
    let detail = res.statusText;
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

// --- Perfumes (public) ---

export function searchPerfumes(params: { q?: string; house?: string; note?: string; limit?: number; offset?: number }) {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.house) qs.set('house', params.house);
  if (params.note) qs.set('note', params.note);
  qs.set('limit', String(params.limit ?? 30));
  qs.set('offset', String(params.offset ?? 0));
  return request<Perfume[]>(`/perfumes?${qs}`);
}

export function getPerfume(id: string) {
  return request<PerfumeDetail>(`/perfumes/${id}`);
}

// --- Me ---

export function getMe() {
  return request<Profile>('/me');
}

export function updateMe(body: { username?: string; display_name?: string; bio?: string; avatar_url?: string }) {
  return request<Profile>('/me', { method: 'PATCH', body: JSON.stringify(body) });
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

export function getUser(username: string) {
  return request<PublicProfile>(`/users/${username}`);
}

export function getUserPerfumes(username: string, status: PerfumeStatus) {
  return request<UserPerfume[]>(`/users/${username}/perfumes?status=${status}`);
}

export function followUser(userId: string) {
  return request<void>(`/users/${userId}/follow`, { method: 'POST' });
}

export function unfollowUser(userId: string) {
  return request<void>(`/users/${userId}/follow`, { method: 'DELETE' });
}

export function getFollowers(username: string) {
  return request<Profile[]>(`/users/${username}/followers`);
}

export function getFollowing(username: string) {
  return request<Profile[]>(`/users/${username}/following`);
}

// --- Feed ---

export function getFeed(cursor?: string) {
  const qs = new URLSearchParams({ limit: '25' });
  if (cursor) qs.set('cursor', cursor);
  return request<FeedPage>(`/feed?${qs}`);
}
