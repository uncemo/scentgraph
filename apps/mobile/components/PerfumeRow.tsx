import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import type { Perfume } from '@/types/api';
import { Bottle } from '@/components/Bottle';

interface PerfumeRowProps {
  perfume: Perfume;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Rank position rendered as a leading number (My Perfumes list). */
  rank?: number;
  /** Score rendered on the right edge. */
  score?: number | null;
  subtitle?: string;
}

export function PerfumeRow({ perfume, onPress, onLongPress, rank, score, subtitle }: PerfumeRowProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {rank != null && <Text style={styles.rank}>{rank}</Text>}
      <Bottle houseName={perfume.house.name} size={40} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {perfume.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {subtitle ?? `${perfume.house.name}${perfume.year ? ` · ${perfume.year}` : ''}`}
        </Text>
      </View>
      {score != null && <Text style={styles.score}>{score.toFixed(1)}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  pressed: {
    backgroundColor: 'rgba(166,107,61,0.06)',
  },
  rank: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.muted,
    width: 28,
    textAlign: 'center',
  },
  info: {
    flex: 1,
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 17,
    color: colors.ink,
  },
  meta: {
    marginTop: 2,
    fontSize: 13,
    color: colors.muted,
  },
  score: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.amber,
  },
});
