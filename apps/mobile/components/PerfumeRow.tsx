import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/constants/theme';
import type { Perfume } from '@/types/api';
import { Bottle } from '@/components/Bottle';
import { Icon } from '@/components/Icon';
import { ScorePill } from '@/components/Chip';

interface PerfumeRowProps {
  perfume: Perfume;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Rank position rendered as a leading badge (My Perfumes, profile top lists). */
  rank?: number;
  /** Score rendered as an amber pill on the right. */
  score?: number | null;
  subtitle?: string;
  /** Custom trailing element; replaces the chevron. */
  trailing?: ReactNode;
  /** Show a chevron on the right when there is nothing else there. */
  chevron?: boolean;
}

function RankBadge({ rank }: { rank: number }) {
  const podium = rank <= 3;
  return (
    <View style={[styles.rank, podium && styles.rankPodium]}>
      <Text style={[styles.rankText, podium && styles.rankTextPodium]}>{rank}</Text>
    </View>
  );
}

export function PerfumeRow({ perfume, onPress, onLongPress, rank, score, subtitle, trailing, chevron = true }: PerfumeRowProps) {
  const meta =
    subtitle ??
    [perfume.house.name, perfume.year ? String(perfume.year) : null, perfume.concentration].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {rank != null && <RankBadge rank={rank} />}
      <Bottle houseName={perfume.house.name} size={42} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {perfume.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {score != null ? <ScorePill score={score} /> : null}
      {trailing ?? (chevron && onPress ? <Icon name="chevron-forward" size={18} color={colors.hairlineStrong} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  pressed: {
    backgroundColor: colors.amberTint,
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankPodium: {
    backgroundColor: colors.amber,
  },
  rankText: {
    fontFamily: fonts.serifBold,
    fontSize: 13,
    color: colors.ink2,
  },
  rankTextPodium: {
    color: colors.paper,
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
    marginTop: 3,
    fontSize: 13,
    color: colors.muted,
  },
  card: {
    borderRadius: radius.l,
  },
});
