import { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import type { Perfume } from '@/types/api';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Icon } from '@/components/Icon';
import { RatingPill, ScorePill } from '@/components/Chip';
import { perfumeMeta } from '@/lib/format';

/** Fixed row height so FlatList can use getItemLayout. */
export const PERFUME_ROW_HEIGHT = 78;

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
  /** Show the catalogue rating pill on the right (search results). */
  showRating?: boolean;
  /** Second line under the meta: accords or a review snippet. */
  detail?: string | null;
}

export function RankBadge({ rank, size = 28 }: { rank: number; size?: number }) {
  const styles = useStyles();
  const podium = rank <= 3;
  return (
    <View style={[styles.rank, podium && styles.rankPodium, { width: size, height: size, borderRadius: size / 2 }]} accessibilityLabel={`Rank ${rank}`}>
      <Text style={[styles.rankText, podium && styles.rankTextPodium, rank >= 100 && { fontSize: 11 }]}>{rank}</Text>
    </View>
  );
}

export function PerfumeRow({ perfume, onPress, onLongPress, rank, score, subtitle, trailing, chevron = true, showRating, detail }: PerfumeRowProps) {
  const t = useTheme();
  const styles = useStyles();
  const meta = subtitle ?? perfumeMeta(perfume);
  const showAccords = detail === undefined;
  const detailLine = showAccords ? (perfume.accords?.length ? perfume.accords.slice(0, 3).join(' · ') : null) : detail;
  // On web a <button> may not contain another <button>; rows with interactive trailing content stay a plain div there.
  const role = onPress && !(Platform.OS === 'web' && trailing) ? ('button' as const) : undefined;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole={role}
      accessibilityLabel={`${perfume.name} by ${perfume.house.name}${rank != null ? `, ranked ${rank}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {rank != null && <RankBadge rank={rank} />}
      <PerfumeImage perfume={perfume} size={44} height={56} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {perfume.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
        {detailLine ? (
          <Text style={[styles.detail, showAccords && styles.accords]} numberOfLines={1}>
            {detailLine}
          </Text>
        ) : null}
      </View>
      {score != null ? <ScorePill score={score} /> : null}
      {showRating && score == null ? <RatingPill rating={perfume.rating} size="sm" /> : null}
      {trailing ?? (chevron && onPress ? <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} /> : null)}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    height: PERFUME_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: t.spacing.gutter,
  },
  pressed: {
    backgroundColor: t.colors.amberTint,
  },
  rank: {
    backgroundColor: t.colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankPodium: {
    backgroundColor: t.colors.amber,
  },
  rankText: {
    fontFamily: t.fonts.serifBold,
    fontSize: 13,
    color: t.colors.ink2,
  },
  rankTextPodium: {
    color: t.colors.onAmber,
  },
  info: {
    flex: 1,
  },
  name: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    lineHeight: 20,
    color: t.colors.ink,
  },
  meta: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 17,
    color: t.colors.muted,
  },
  detail: {
    marginTop: 1,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.amberDeep,
  },
  accords: {
    textTransform: 'capitalize',
  },
}));
