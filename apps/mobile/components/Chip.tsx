import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, noteFamilyTint, radius } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';

interface ChipProps {
  label: string;
  /** Tint keyed on a note family; omitted = neutral. */
  family?: string | null;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
  size?: 'sm' | 'md';
}

/** Small rounded label. Used for metadata (year, concentration), note pills and filters. */
export function Chip({ label, family, icon, selected, onPress, size = 'md' }: ChipProps) {
  const tint = family !== undefined ? noteFamilyTint(family) : null;
  const bg = selected ? colors.ink : (tint?.bg ?? colors.paperDeep);
  const fg = selected ? colors.paper : (tint?.fg ?? colors.ink2);
  const body = (
    <View style={[styles.chip, size === 'sm' && styles.chipSm, { backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 12 : 14} color={fg} /> : null}
      <Text style={[styles.label, size === 'sm' && styles.labelSm, { color: fg }]}>{label}</Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

/** Amber pill with a score, used wherever a 0–10 score is shown inline. */
export function ScorePill({ score, size = 'md' }: { score: number | null | undefined; size?: 'sm' | 'md' }) {
  if (score == null) return null;
  return (
    <View style={[styles.score, size === 'sm' && styles.scoreSm]}>
      <Text style={[styles.scoreText, size === 'sm' && styles.scoreTextSm]}>{score.toFixed(1)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  chipSm: {
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  labelSm: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
  pressed: {
    opacity: 0.7,
  },
  score: {
    backgroundColor: colors.amberTint,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minWidth: 44,
    alignItems: 'center',
  },
  scoreSm: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 38,
  },
  scoreText: {
    fontFamily: fonts.serifBold,
    fontSize: 15,
    color: colors.amberDeep,
  },
  scoreTextSm: {
    fontSize: 13,
  },
});
