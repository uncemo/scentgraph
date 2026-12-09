// Circular score badge (Beli): white fill, thin ring, number in the ring colour.
// Colour by score: ≥ 8.0 green, 5.0–7.9 amber, < 5.0 red; null → muted dashed ring with "–".
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { formatCount } from '@/lib/format';

export type ScoreRingSize = 's' | 'm' | 'l' | number;

interface ScoreRingProps {
  /** 0–10, or null/undefined for "no score yet". */
  score: number | null | undefined;
  /** s = 32 px (lists), m = 40 px (rows, feed), l = 56 px (perfume page); or an explicit diameter. */
  size?: ScoreRingSize;
  /** Small teal bubble hanging off the bottom-right (community count). */
  count?: number | null;
  /** Caption under the ring ("Your score", "Friends", "Community"). */
  label?: string;
  /** Override the ring colour (e.g. teal for a community ring). */
  color?: string;
  /** Text shown when score is null; default "–". */
  emptyText?: string;
  style?: StyleProp<ViewStyle>;
}

const presets: Record<'s' | 'm' | 'l', { d: number; font: number; ring: number }> = {
  s: { d: 32, font: 13, ring: 1.5 },
  m: { d: 40, font: 15, ring: 1.5 },
  l: { d: 56, font: 20, ring: 2 },
};

export function ringDiameter(size: ScoreRingSize = 'm'): number {
  return typeof size === 'number' ? size : presets[size].d;
}

export function ScoreRing({ score, size = 'm', count, label, color, emptyText = '–', style }: ScoreRingProps) {
  const t = useTheme();
  const styles = useStyles();
  const p = typeof size === 'number' ? { d: size, font: Math.round(size * 0.36), ring: size >= 50 ? 2 : 1.5 } : presets[size];
  const has = score != null && !Number.isNaN(score);
  const ringColor = color ?? t.scoreColor(has ? score : null);
  const text = has ? (Number.isInteger(score) ? String(score) : score.toFixed(1)) : emptyText;
  return (
    <View style={[styles.wrap, style]} accessibilityLabel={has ? `Score ${text} out of 10` : 'No score yet'}>
      <View
        style={[
          styles.ring,
          { width: p.d, height: p.d, borderRadius: p.d / 2, borderWidth: p.ring, borderColor: ringColor },
          !has && styles.ringEmpty,
        ]}
      >
        <Text style={[styles.text, { fontSize: p.font, color: ringColor }]} numberOfLines={1} allowFontScaling={false}>
          {text}
        </Text>
        {count != null && count > 0 ? (
          <View style={[styles.bubble, { right: -p.d * 0.18, bottom: -p.d * 0.12 }]}>
            <Text style={styles.bubbleText} allowFontScaling={false}>
              {formatCount(count)}
            </Text>
          </View>
        ) : null}
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: {
    alignItems: 'center',
  },
  ring: {
    backgroundColor: t.colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringEmpty: {
    borderStyle: 'dashed',
  },
  text: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bubble: {
    position: 'absolute',
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: t.colors.card,
  },
  bubbleText: {
    fontSize: 10,
    fontWeight: '700',
    color: t.colors.onAccent,
  },
  label: {
    marginTop: 6,
    ...t.type.meta,
    color: t.colors.muted,
    textAlign: 'center',
  },
}));
