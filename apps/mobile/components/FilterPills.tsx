// Horizontally scrolling outlined filter pills (Beli): 34 px tall, radius 999, 1 px hairline.
// Active pill = teal tint + teal border + teal text. The leading icon pill shows a count badge.
import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { haptic } from '@/lib/haptics';

interface FilterPillsProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Inset of the first/last pill; defaults to the screen gutter. */
  inset?: number;
}

/** Scroll row for FilterPill / FilterIconPill children. */
export function FilterPills({ children, style, inset }: FilterPillsProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={style}
      contentContainerStyle={[styles.row, { paddingHorizontal: inset ?? t.spacing.gutter }]}
    >
      {children}
    </ScrollView>
  );
}

interface FilterPillProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  /** Trailing chevron: the pill opens a picker ("House ⌄"). */
  chevron?: boolean;
  icon?: IconName;
  /** Trailing × that clears this filter (shown instead of the chevron when active). */
  onClear?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function FilterPill({ label, active, onPress, chevron, icon, onClear, accessibilityLabel, style }: FilterPillProps) {
  const t = useTheme();
  const styles = useStyles();
  const fg = active ? t.colors.accent : t.colors.ink2;
  const showClear = !!(active && onClear);
  // The clear × is a sibling of the main Pressable, never nested: on web a <button> may not contain a <button>.
  return (
    <View style={[styles.pill, active && styles.pillActive, showClear && styles.pillWithClear, style]}>
      <Pressable
        onPress={() => {
          haptic.select();
          onPress?.();
        }}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ selected: !!active }}
        style={({ pressed }) => [styles.pillMain, pressed && styles.pressed]}
      >
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <Text style={[styles.label, { color: fg }, active && styles.labelActive]} numberOfLines={1}>
          {label}
        </Text>
        {!showClear && chevron ? <Icon name="chevron-down" size={14} color={fg} /> : null}
      </Pressable>
      {showClear ? (
        <Pressable onPress={onClear} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Clear ${label}`} style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
          <Icon name="close-circle" size={16} color={fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

interface FilterIconPillProps {
  /** Number of active filters; > 0 shows the badge. */
  count?: number;
  onPress: () => void;
  icon?: IconName;
  accessibilityLabel?: string;
}

/** Leading teal-tinted "filters" pill with a count badge. */
export function FilterIconPill({ count = 0, onPress, icon = 'options-outline', accessibilityLabel }: FilterIconPillProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (count ? `Filters, ${count} active` : 'Filters')}
      style={({ pressed }) => [styles.pill, styles.iconPill, pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={t.colors.accent} />
      {count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export const FILTER_PILL_HEIGHT = 34;

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: FILTER_PILL_HEIGHT,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.hairlineStrong,
    backgroundColor: t.colors.paper,
    overflow: 'hidden',
  },
  pillMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: '100%',
    paddingHorizontal: 13,
  },
  pillWithClear: {
    paddingRight: 0,
  },
  clear: {
    height: '100%',
    paddingLeft: 2,
    paddingRight: 10,
    marginLeft: -6,
    justifyContent: 'center',
  },
  pillActive: {
    borderColor: t.colors.accent,
    backgroundColor: t.colors.accentTint,
  },
  iconPill: {
    width: 40,
    justifyContent: 'center',
    borderColor: t.colors.accent,
    backgroundColor: t.colors.accentTint,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  labelActive: {
    fontWeight: '600',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: t.colors.paper,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: t.colors.onAccent,
  },
}));
