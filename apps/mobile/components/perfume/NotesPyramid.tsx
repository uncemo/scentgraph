// Notes pyramid (perfume page): Top / Heart / Base tiers with a widening teal bar and tinted note chips.
import { Text, View } from 'react-native';
import { makeStyles } from '@/lib/theme';
import { NotePill } from '@/components/NotePill';
import type { Note, PerfumeDetail } from '@/types/api';

const TIERS: { key: keyof PerfumeDetail['notes']; label: string; hint: string; width: `${number}%` }[] = [
  { key: 'top', label: 'Top', hint: 'first 15 minutes', width: '40%' },
  { key: 'heart', label: 'Heart', hint: 'the next few hours', width: '70%' },
  { key: 'base', label: 'Base', hint: 'what lingers', width: '100%' },
];

export function countNotes(notes: PerfumeDetail['notes']): number {
  return TIERS.reduce((n, tier) => n + (notes[tier.key]?.length ?? 0), 0);
}

export function NotesPyramid({ notes }: { notes: PerfumeDetail['notes'] }) {
  const styles = useStyles();
  if (countNotes(notes) === 0) return <Text style={styles.empty}>No notes listed yet.</Text>;
  return (
    <View style={styles.pyramid}>
      {TIERS.map((tier) => (
        <Tier key={tier.key} label={tier.label} hint={tier.hint} width={tier.width} notes={notes[tier.key] ?? []} />
      ))}
    </View>
  );
}

function Tier({ label, hint, notes, width }: { label: string; hint: string; notes: Note[]; width: `${number}%` }) {
  const styles = useStyles();
  if (notes.length === 0) return null;
  return (
    <View style={styles.tier}>
      <View style={styles.tierHead}>
        <Text style={styles.tierTitle}>{label}</Text>
        <Text style={styles.tierHint}>{hint}</Text>
      </View>
      <View style={[styles.tierBar, { width }]} />
      <View style={styles.pills}>
        {notes.map((n) => (
          <NotePill key={n.id} label={n.name} family={n.family} />
        ))}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  pyramid: {
    gap: 18,
  },
  empty: {
    ...t.type.bodySm,
    color: t.colors.muted,
  },
  tier: {
    gap: 8,
  },
  tierHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  tierTitle: {
    ...t.type.eyebrow,
    color: t.colors.ink2,
  },
  tierHint: {
    ...t.type.caption,
    color: t.colors.muted,
  },
  tierBar: {
    height: 3,
    borderRadius: 2,
    backgroundColor: t.colors.accentSoft,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
}));
