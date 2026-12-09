// Small text helpers shared across screens.
import type { Perfume } from '@/types/api';

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Dior · 2015 · EDP" */
export function perfumeMeta(p: Perfume, opts: { house?: boolean } = { house: true }) {
  return [opts.house ? p.house.name : null, p.year ? String(p.year) : null, p.concentration].filter(Boolean).join(' · ');
}

export function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Share text for a perfume page. */
export function shareText(p: { name: string; house: { name: string }; year: number | null; accords: string[]; rating: number | null }) {
  const bits = [`${p.name} by ${p.house.name}`];
  if (p.year) bits.push(`(${p.year})`);
  const line1 = bits.join(' ');
  const line2 = p.accords.length ? `Accords: ${p.accords.slice(0, 4).join(', ')}` : null;
  const line3 = p.rating != null ? `Community rating ${p.rating.toFixed(1)}/5` : null;
  return [line1, line2, line3, 'Ranked on ScentGraph'].filter(Boolean).join('\n');
}

/** Estimated comparisons to slot a new perfume into a list of n (binary search). */
export function estimateComparisons(n: number) {
  return Math.max(1, Math.ceil(Math.log2(n + 1)));
}
