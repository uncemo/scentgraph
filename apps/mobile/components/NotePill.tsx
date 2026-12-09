import { Chip } from '@/components/Chip';

/** A perfume note, tinted by its olfactive family. */
export function NotePill({ label, family, onPress }: { label: string; family?: string | null; onPress?: () => void }) {
  return <Chip label={label} family={family ?? null} onPress={onPress} />;
}

/** A main accord ("woody", "warm spicy"), tinted by its own name. */
export function AccordChip({ accord, size = 'md', onPress, selected }: { accord: string; size?: 'sm' | 'md'; onPress?: () => void; selected?: boolean }) {
  return <Chip label={accord} family={accord} size={size} onPress={onPress} selected={selected} />;
}
