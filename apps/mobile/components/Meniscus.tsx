import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

interface MeniscusProps {
  /** 0–10, or null when there is no data yet. */
  score: number | null;
  size?: number;
  label?: string;
}

/**
 * A round "glass" filled with amber liquid to a height proportional to the score;
 * the curved surface is the meniscus. The score reads on top.
 */
export function Meniscus({ score, size = 84, label }: MeniscusProps) {
  const fraction = score == null ? 0 : Math.max(0, Math.min(1, score / 10));
  const onLiquid = fraction > 0.58;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.vessel, { width: size, height: size, borderRadius: size / 2 }]}>
        <View
          style={[
            styles.liquid,
            {
              height: `${fraction * 100}%`,
              borderTopLeftRadius: size * 0.35,
              borderTopRightRadius: size * 0.35,
            },
          ]}
        />
        <View style={[styles.gloss, { width: size * 0.18, height: size * 0.5, left: size * 0.16, top: size * 0.14, borderRadius: size * 0.1 }]} />
        <Text style={[styles.score, { fontSize: size * 0.32, color: onLiquid ? colors.paper : colors.ink }]}>
          {score == null ? '–' : score.toFixed(1)}
        </Text>
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  vessel: {
    borderWidth: 2,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.card,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  liquid: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.amber,
  },
  gloss: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  score: {
    fontFamily: fonts.serifBold,
  },
  label: {
    marginTop: 8,
    fontSize: 12,
    color: colors.muted,
  },
});
