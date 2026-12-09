// Client-side sort/filter model for the Lists tab (applied to the already-loaded list).
import type { Gender, Perfume, UserPerfume } from '@/types/api';

export type ListSort = 'score' | 'recent' | 'name';

export interface ListFilters {
  sort: ListSort;
  gender: Gender | null;
  concentration: string | null;
}

export const defaultFilters: ListFilters = { sort: 'score', gender: null, concentration: null };

export const sortLabel: Record<ListSort, string> = {
  score: 'My score',
  recent: 'Recently added',
  name: 'A–Z',
};

export const genderOptions: { value: Gender; label: string }[] = [
  { value: 'masculine', label: 'Masculine' },
  { value: 'feminine', label: 'Feminine' },
  { value: 'unisex', label: 'Unisex' },
];

export const concentrationOptions = ['EDT', 'EDP', 'Parfum', 'Extrait', 'Cologne'];

export function activeFilterCount(f: ListFilters, defaultSort: ListSort) {
  return (f.sort !== defaultSort ? 1 : 0) + (f.gender ? 1 : 0) + (f.concentration ? 1 : 0);
}

function matches(p: Perfume, f: ListFilters) {
  if (f.gender && p.gender !== f.gender) return false;
  if (f.concentration && (p.concentration ?? '').toLowerCase() !== f.concentration.toLowerCase()) return false;
  return true;
}

/** Filter + sort my rows. `score` falls back to rank position (best first). */
export function applyUserPerfumeFilters(rows: UserPerfume[], f: ListFilters): UserPerfume[] {
  const out = rows.filter((r) => matches(r.perfume, f));
  switch (f.sort) {
    case 'score':
      out.sort((a, b) => (a.rank_position ?? Number.MAX_SAFE_INTEGER) - (b.rank_position ?? Number.MAX_SAFE_INTEGER) || (b.score ?? -1) - (a.score ?? -1));
      break;
    case 'recent':
      out.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case 'name':
      out.sort((a, b) => a.perfume.name.localeCompare(b.perfume.name));
      break;
  }
  return out;
}

/** Filter + sort plain perfumes (recs). `score` keeps the server order. */
export function applyPerfumeFilters(rows: Perfume[], f: ListFilters): Perfume[] {
  const out = rows.filter((p) => matches(p, f));
  if (f.sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
