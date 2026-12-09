// Text tab bar (Beli): 15 px labels, active = bold ink + 2 px teal underline, inactive grey,
// hairline under the whole bar. `Tried · Want to try · Recs`.
import { Pressable, ScrollView, StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';

export interface TextTab<T extends string> {
  value: T;
  label: string;
  /** Appended in grey ("Tried 12"). */
  count?: number;
}

interface TextTabsProps<T extends string> {
  tabs: TextTab<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Horizontal scroll instead of equal-width tabs (5+ tabs). */
  scrollable?: boolean;
  /** Hide the hairline under the bar (when the parent draws its own). */
  noBorder?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function TextTabs<T extends string>({ tabs, value, onChange, scrollable, noBorder, style }: TextTabsProps<T>) {
  const styles = useStyles();
  const items = tabs.map((tab) => {
    const active = tab.value === value;
    return (
      <Pressable
        key={tab.value}
        onPress={() => {
          if (active) return;
          haptic.select();
          onChange(tab.value);
        }}
        accessibilityRole="tab"
        accessibilityLabel={tab.count != null ? `${tab.label}, ${tab.count}` : tab.label}
        accessibilityState={{ selected: active }}
        style={[styles.tab, !scrollable && styles.tabFlex]}
      >
        <View style={styles.labelRow}>
          <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
            {tab.label}
          </Text>
          {tab.count != null ? <Text style={[styles.count, active && styles.countActive]}>{tab.count}</Text> : null}
        </View>
        <View style={[styles.underline, active && styles.underlineActive]} />
      </Pressable>
    );
  });
  return (
    <View style={[styles.bar, !noBorder && styles.border, style]} accessibilityRole="tablist">
      {scrollable ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {items}
        </ScrollView>
      ) : (
        <View style={styles.row}>{items}</View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    backgroundColor: t.colors.paper,
  },
  border: {
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  row: {
    flexDirection: 'row',
  },
  scroll: {
    paddingHorizontal: t.spacing.gutter - 12,
  },
  tab: {
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'flex-end',
  },
  tabFlex: {
    flex: 1,
    alignItems: 'center',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingTop: 12,
    paddingBottom: 10,
  },
  label: {
    ...t.type.tab,
    color: t.colors.muted,
  },
  labelActive: {
    color: t.colors.ink,
    fontWeight: '700',
  },
  count: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  countActive: {
    color: t.colors.ink2,
  },
  underline: {
    height: 2,
    width: '100%',
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  underlineActive: {
    backgroundColor: t.colors.accent,
  },
}));
