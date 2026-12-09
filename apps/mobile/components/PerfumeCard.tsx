// Vertical card for carousels: image tile, house, name, rating pill.
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles } from '@/lib/theme';
import { PerfumeImage } from '@/components/PerfumeImage';
import { RatingPill } from '@/components/Chip';
import { ScoreRing } from '@/components/ScoreRing';
import { Tappable } from '@/components/Tappable';
import { haptic } from '@/lib/haptics';
import type { Perfume } from '@/types/api';

export const PERFUME_CARD_WIDTH = 148;
export const PERFUME_CARD_GAP = 12;

interface PerfumeCardProps {
  perfume: Perfume;
  /** Show a 0–10 score (e.g. a user's own) instead of the catalogue rating. */
  score?: number | null;
  rank?: number;
  width?: number;
  onPress?: () => void;
}

export function PerfumeCard({ perfume, score, rank, width = PERFUME_CARD_WIDTH, onPress }: PerfumeCardProps) {
  const styles = useStyles();
  const router = useRouter();
  const tile = width;
  return (
    <Tappable
      style={[styles.card, { width }]}
      accessibilityRole="button"
      accessibilityLabel={`${perfume.name} by ${perfume.house.name}`}
      onPress={() => {
        haptic.light();
        if (onPress) onPress();
        else router.push(`/perfume/${perfume.id}`);
      }}
    >
      <View style={styles.tileWrap}>
        <PerfumeImage perfume={perfume} size={tile} height={tile * 1.1} tile />
        {rank != null ? (
          <View style={styles.rankBadge}>
            <Text style={styles.rankText}>#{rank}</Text>
          </View>
        ) : null}
        <View style={styles.pill}>
          {score != null ? <ScoreRing score={score} size="s" /> : <RatingPill rating={perfume.rating} size="sm" />}
        </View>
      </View>
      <Text style={styles.house} numberOfLines={1}>
        {perfume.house.name}
      </Text>
      <Text style={styles.name} numberOfLines={2}>
        {perfume.name}
      </Text>
    </Tappable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: 3,
  },
  tileWrap: {
    position: 'relative',
    marginBottom: 6,
  },
  pill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
  },
  rankBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: t.colors.accent,
    borderRadius: t.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  rankText: {
    fontWeight: '700',
    fontSize: 12,
    color: t.colors.onAccent,
  },
  house: {
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  name: {
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 19,
    color: t.colors.ink,
    minHeight: 38,
  },
}));
