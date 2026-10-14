import { Chip } from '@/components/Chip';

/** A perfume note, tinted by its olfactive family. */
export function NotePill({ label, family }: { label: string; family?: string | null }) {
  return <Chip label={label} family={family ?? null} />;
}
