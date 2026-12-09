// Profile stats row (Beli): `Tried · Want · Followers · Following`, value bold over grey label,
// each cell tappable when it has onPress. Hairlines above/below, no card.
import { Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles } from '@/lib/theme';
import { formatCount } from '@/lib/format';

export interface StatItem {
  label: string;
  value: number | string;
  onPress?: () => void;
}

interface StatsRowProps {
  items: StatItem[];
  /** Hairlines above and below (default true). */
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function StatsRow({ items, bordered = true, style }: StatsRowProps) {
  const styles = useStyles();
  return (
    <View style={[styles.row, bordered && styles.bordered, style]}>
      {items.map((s) => (
        <Pressable
          key={s.label}
          onPress={s.onPress}
          disabled={!s.onPress}
          accessibilityRole={s.onPress ? 'button' : undefined}
          accessibilityLabel={`${s.value} ${s.label}`}
          style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
        >
          <Text style={styles.value}>{typeof s.value === 'number' ? formatCount(s.value) : s.value}</Text>
          <Text style={[styles.label, s.onPress && styles.labelLink]}>{s.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 10,
  },
  bordered: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: t.colors.hairline,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  value: {
    ...t.type.title,
    color: t.colors.ink,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  labelLink: {
    textDecorationLine: 'underline',
    textDecorationColor: t.colors.hairlineStrong,
  },
}));
