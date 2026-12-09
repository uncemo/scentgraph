// Explore filter model shared by the Explore tab and the Filters sheet.
import type { Gender, PerfumeQuery, PerfumeSort } from '@/types/api';

export interface Filters {
  gender: Gender | null;
  concentration: string | null;
  house: { slug: string; name: string } | null;
  accord: string | null;
  note: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  sort: PerfumeSort | null;
}

export const EMPTY_FILTERS: Filters = {
  gender: null,
  concentration: null,
  house: null,
  accord: null,
  note: null,
  yearFrom: null,
  yearTo: null,
  sort: null,
};

export const GENDERS: { value: Gender; label: string }[] = [
  { value: 'feminine', label: 'Feminine' },
  { value: 'masculine', label: 'Masculine' },
  { value: 'unisex', label: 'Unisex' },
];

export const CONCENTRATIONS = ['EDT', 'EDP', 'Parfum', 'Extrait', 'Cologne'];

export const COMMON_ACCORDS = [
  'woody',
  'floral',
  'citrus',
  'sweet',
  'fresh',
  'warm spicy',
  'fresh spicy',
  'amber',
  'musky',
  'powdery',
  'aromatic',
  'green',
  'fruity',
  'vanilla',
  'white floral',
  'rose',
  'leather',
  'smoky',
  'earthy',
  'aquatic',
  'balsamic',
  'oud',
  'tobacco',
  'lavender',
  'animalic',
];

export const YEAR_PRESETS: { label: string; from: number | null; to: number | null }[] = [
  { label: '2020s', from: 2020, to: null },
  { label: '2010s', from: 2010, to: 2019 },
  { label: '2000s', from: 2000, to: 2009 },
  { label: '1990s', from: 1990, to: 1999 },
  { label: 'Before 1990', from: null, to: 1989 },
];

export const SORTS: { value: PerfumeSort; label: string; needsQuery?: boolean }[] = [
  { value: 'relevance', label: 'Relevance', needsQuery: true },
  { value: 'popular', label: 'Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'A–Z' },
];

/** Number of active (non-sort) filters, for the badge. */
export function activeFilterCount(f: Filters): number {
  let n = 0;
  if (f.gender) n++;
  if (f.concentration) n++;
  if (f.house) n++;
  if (f.accord) n++;
  if (f.note) n++;
  if (f.yearFrom != null || f.yearTo != null) n++;
  return n;
}

export function hasAnyFilter(f: Filters): boolean {
  return activeFilterCount(f) > 0;
}

export function toQuery(f: Filters, q: string): Omit<PerfumeQuery, 'limit' | 'offset'> {
  return {
    q: q || undefined,
    gender: f.gender ?? undefined,
    concentration: f.concentration ?? undefined,
    house: f.house?.slug,
    accord: f.accord ?? undefined,
    note: f.note ?? undefined,
    year_from: f.yearFrom ?? undefined,
    year_to: f.yearTo ?? undefined,
    sort: f.sort ?? undefined,
  };
}

export function yearLabel(from: number | null, to: number | null): string {
  if (from != null && to != null) return from === to ? String(from) : `${from}–${to}`;
  if (from != null) return `${from}+`;
  if (to != null) return `≤ ${to}`;
  return '';
}

/** Removable chips describing the active filters, with a remover for each. */
export function filterChips(f: Filters): { key: string; label: string; remove: (f: Filters) => Filters }[] {
  const chips: { key: string; label: string; remove: (f: Filters) => Filters }[] = [];
  if (f.house) chips.push({ key: 'house', label: f.house.name, remove: (x) => ({ ...x, house: null }) });
  if (f.gender) chips.push({ key: 'gender', label: GENDERS.find((g) => g.value === f.gender)?.label ?? f.gender, remove: (x) => ({ ...x, gender: null }) });
  if (f.concentration) chips.push({ key: 'conc', label: f.concentration, remove: (x) => ({ ...x, concentration: null }) });
  if (f.accord) chips.push({ key: 'accord', label: f.accord, remove: (x) => ({ ...x, accord: null }) });
  if (f.note) chips.push({ key: 'note', label: `Note: ${f.note}`, remove: (x) => ({ ...x, note: null }) });
  if (f.yearFrom != null || f.yearTo != null) chips.push({ key: 'year', label: yearLabel(f.yearFrom, f.yearTo), remove: (x) => ({ ...x, yearFrom: null, yearTo: null }) });
  return chips;
}
