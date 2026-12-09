// v2 perfume row, now a thin wrapper over ListRow. New code: use ListRow.
import { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { makeStyles } from '@/lib/theme';
import { ListRow, LIST_ROW_HEIGHT } from '@/components/ListRow';
import type { Perfume } from '@/types/api';

/** Fixed row height so FlatList can use getItemLayout. */
export const PERFUME_ROW_HEIGHT = LIST_ROW_HEIGHT;

interface PerfumeRowProps {
  perfume: Perfume;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Rank position rendered as a leading number. */
  rank?: number;
  /** Score rendered as a ring on the right. */
  score?: number | null;
  subtitle?: string;
  /** Custom trailing element; replaces the ring/chevron. */
  trailing?: ReactNode;
  /** Show a chevron on the right when there is nothing else there. */
  chevron?: boolean;
  /** Show the catalogue rating on the right (search results). */
  showRating?: boolean;
  /** Second line under the meta: accords or a review snippet. */
  detail?: string | null;
}

export function PerfumeRow({ perfume, onPress, onLongPress, rank, score, subtitle, trailing, chevron = true, showRating, detail }: PerfumeRowProps) {
  return (
    <ListRow
      perfume={perfume}
      onPress={onPress}
      onLongPress={onLongPress}
      rank={rank}
      score={score === null ? undefined : score}
      meta={subtitle}
      trailing={trailing}
      chevron={chevron}
      showRating={showRating}
      detail={detail}
    />
  );
}

/** v2 rank badge: a grey/teal circle with the position. Kept for the rank result screen. */
export function RankBadge({ rank, size = 28 }: { rank: number; size?: number }) {
  const styles = useStyles();
  const podium = rank <= 3;
  return (
    <View style={[styles.rank, podium && styles.rankPodium, { width: size, height: size, borderRadius: size / 2 }]} accessibilityLabel={`Rank ${rank}`}>
      <Text style={[styles.rankText, podium && styles.rankTextPodium, rank >= 100 && { fontSize: 11 }]}>{rank}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  rank: {
    backgroundColor: t.colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankPodium: {
    backgroundColor: t.colors.accent,
  },
  rankText: {
    fontWeight: '700',
    fontSize: 13,
    color: t.colors.ink2,
  },
  rankTextPodium: {
    color: t.colors.onAccent,
  },
}));
