// Chips (Beli): small rounded labels for accords, notes, metadata and scent-profile items.
// Neutral = grey fill; `family` = olfactive tint; `selected` = teal fill; `outlined` = hairline.
// For the horizontally scrolling filter row use FilterPill instead.
import { Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { ScoreRing } from '@/components/ScoreRing';
import { haptic } from '@/lib/haptics';
import { formatCount } from '@/lib/format';

export { formatCount };

interface ChipProps {
  label: string;
  /** Tint keyed on a note family or accord; omitted = neutral. */
  family?: string | null;
  icon?: IconName;
  /** Trailing icon (e.g. chevron-down for a picker, close for removable filter). */
  trailingIcon?: IconName;
  selected?: boolean;
  onPress?: () => void;
  size?: 'sm' | 'md';
  /** Outline instead of filled background. */
  outlined?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Chip({ label, family, icon, trailingIcon, selected, onPress, size = 'md', outlined, style, accessibilityLabel }: ChipProps) {
  const t = useTheme();
  const styles = useStyles();
  const tint = family !== undefined ? t.tint(family) : null;
  const bg = selected ? t.colors.accent : outlined ? 'transparent' : (tint?.bg ?? t.colors.paperDeep);
  const fg = selected ? t.colors.onAccent : (tint?.fg ?? t.colors.ink2);
  const iconSize = size === 'sm' ? 12 : 14;
  const body = (
    <View
      style={[
        styles.chip,
        size === 'sm' && styles.chipSm,
        { backgroundColor: bg },
        outlined && !selected && { borderWidth: 1, borderColor: t.colors.hairlineStrong },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={iconSize} color={fg} /> : null}
      <Text style={[styles.label, size === 'sm' && styles.labelSm, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {trailingIcon ? <Icon name={trailingIcon} size={iconSize} color={fg} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [styles.touch, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** v2 name for a 0–10 score badge; now renders a ScoreRing (sm → s, md → m, lg → l). */
export function ScorePill({ score, size = 'md', style }: { score: number | null | undefined; size?: 'sm' | 'md' | 'lg'; style?: StyleProp<ViewStyle> }) {
  if (score == null) return null;
  return <ScoreRing score={score} size={size === 'sm' ? 's' : size === 'lg' ? 'l' : 'm'} style={style} />;
}

/** Compact community rating (0–5 star scale from the catalogue) with optional count. */
export function RatingPill({
  rating,
  count,
  size = 'md',
  onDark = false,
}: {
  rating: number | null | undefined;
  count?: number | null;
  size?: 'sm' | 'md';
  /** Render for use over an image / dark surface. */
  onDark?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles();
  if (rating == null) return null;
  const fg = onDark ? '#FFFFFF' : t.colors.accent;
  return (
    <View style={[styles.rating, size === 'sm' && styles.ratingSm, onDark && styles.ratingDark]} accessibilityLabel={`Rated ${rating.toFixed(1)} out of 5`}>
      <Icon name="star" size={size === 'sm' ? 10 : 12} color={fg} />
      <Text style={[styles.ratingText, size === 'sm' && styles.ratingTextSm, { color: fg }]}>{rating.toFixed(1)}</Text>
      {count != null && count > 0 ? <Text style={[styles.ratingCount, { color: fg }]}>{formatCount(count)}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  touch: {
    minHeight: 32,
    justifyContent: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: t.radius.pill,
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
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: t.colors.accentTint,
    borderRadius: t.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  ratingSm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingDark: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  ratingText: {
    fontWeight: '700',
    fontSize: 13,
  },
  ratingTextSm: {
    fontSize: 11,
  },
  ratingCount: {
    fontSize: 11,
    opacity: 0.8,
  },
}));
