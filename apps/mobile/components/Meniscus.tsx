import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

interface MeniscusProps {
  /** 0–10, or null when there is no data yet. */
  score: number | null;
  size?: number;
  label?: string;
}

/**
 * A circular "glass" filled with amber liquid to a height proportional to the
 * score — the curved liquid surface is the meniscus. Score reads on top.
 */
export function Meniscus({ score, size = 72, label }: MeniscusProps) {
  const fraction = score == null ? 0 : Math.max(0, Math.min(1, score / 10));
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.vessel, { width: size, height: size, borderRadius: size / 2 }]}>
        <View
          style={[
            styles.liquid,
            {
              height: `${fraction * 100}%`,
              borderTopLeftRadius: size * 0.3,
              borderTopRightRadius: size * 0.3,
            },
          ]}
        />
        <Text
          style={[
            styles.score,
            { fontSize: size * 0.3, color: fraction > 0.62 ? colors.paper : colors.ink },
          ]}
        >
          {score == null ? '–' : score.toFixed(1)}
        </Text>
      </View>
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  vessel: {
    borderWidth: 1.5,
    borderColor: colors.hairline,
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
  score: {
    fontFamily: fonts.serif,
  },
  label: {
    marginTop: 6,
    fontSize: 12,
    color: colors.muted,
  },
});
