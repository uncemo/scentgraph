import { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { haptic } from '@/lib/haptics';

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const t = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useRef(new Animated.Value(0)).current;
  const segment = width > 0 ? (width - 8) / options.length : 0;

  useEffect(() => {
    Animated.spring(x, { toValue: index * segment, useNativeDriver: true, ...t.motion.spring }).start();
  }, [index, segment, x, t.motion.spring]);

  return (
    <View style={styles.track} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {segment > 0 ? <Animated.View style={[styles.thumb, { width: segment, transform: [{ translateX: x }] }]} /> : null}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (!active) {
                haptic.select();
                onChange(opt.value);
              }
            }}
            accessibilityRole="tab"
            accessibilityLabel={opt.count != null ? `${opt.label}, ${opt.count}` : opt.label}
            accessibilityState={{ selected: active }}
            style={styles.segment}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{opt.label}</Text>
            {opt.count != null ? <Text style={[styles.count, active && styles.countActive]}>{opt.count}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  track: {
    flexDirection: 'row',
    backgroundColor: t.colors.paperDeep,
    borderRadius: t.radius.m,
    padding: 4,
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: t.colors.card,
    borderRadius: t.radius.m - 4,
    ...t.shadow.card,
    shadowOpacity: t.isDark ? 0 : 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    borderWidth: t.isDark ? 1 : 0,
    borderColor: t.colors.hairline,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: t.radius.m - 4,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: t.colors.muted,
  },
  labelActive: {
    fontFamily: t.fonts.serif,
    fontWeight: undefined,
    color: t.colors.ink,
  },
  count: {
    fontSize: 12,
    color: t.colors.muted,
    backgroundColor: t.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
    borderRadius: t.radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  countActive: {
    color: t.colors.amberDeep,
    backgroundColor: t.colors.amberTint,
  },
}));
