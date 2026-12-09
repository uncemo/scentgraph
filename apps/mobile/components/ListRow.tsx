// Perfume list row (Beli): image, bold title, meta "EDP · 2015 · Dior", second meta line,
// score ring on the right, labelled ⊕ / bookmark actions under it, hairline below. No card.
import { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import type { Perfume } from '@/types/api';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Icon, IconName } from '@/components/Icon';
import { ScoreRing } from '@/components/ScoreRing';
import { perfumeMeta } from '@/lib/format';
import { haptic } from '@/lib/haptics';

/** Fixed row height so FlatList can use getItemLayout. */
export const LIST_ROW_HEIGHT = 92;

export interface ListRowProps {
  perfume: Perfume;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Leading "#3" (ranked lists). */
  rank?: number;
  /** 0–10 score → ScoreRing on the right. `null` draws an empty ring; omit for none. */
  score?: number | null;
  /** Community count bubble on the ring. */
  scoreCount?: number | null;
  /** First meta line; default "EDP · 2015 · House". */
  meta?: string;
  /** Second meta line; default = top 3 accords. Pass null to hide. */
  detail?: string | null;
  /** ⊕ action ("Rank"). Shown as a filled check when `added`. */
  onAdd?: () => void;
  added?: boolean;
  /** Bookmark action ("Save"). Filled teal when `bookmarked`. */
  onBookmark?: () => void;
  bookmarked?: boolean;
  /** Show the catalogue rating (0–5 ★) when there is no score (search results). */
  showRating?: boolean;
  /** Replaces the ring + actions column. */
  trailing?: ReactNode;
  /** Chevron when there is nothing else on the right (default true when onPress is set). */
  chevron?: boolean;
  /** Hairline under the row (default true). */
  divider?: boolean;
  /** v2 alias of `meta`. */
  subtitle?: string;
}

export function ListRow({
  perfume,
  onPress,
  onLongPress,
  rank,
  score,
  scoreCount,
  meta,
  detail,
  onAdd,
  added,
  onBookmark,
  bookmarked,
  showRating,
  trailing,
  chevron = true,
  divider = true,
  subtitle,
}: ListRowProps) {
  const t = useTheme();
  const styles = useStyles();
  const metaLine = meta ?? subtitle ?? perfumeMeta(perfume);
  const detailLine = detail === undefined ? (perfume.accords?.length ? perfume.accords.slice(0, 3).join(' · ') : null) : detail;
  const hasActions = !!(onAdd || onBookmark);
  const hasScore = score !== undefined;
  // On web a <button> may not contain another <button>; rows with interactive content stay a plain div there.
  const role = onPress && !(Platform.OS === 'web' && (hasActions || trailing)) ? ('button' as const) : undefined;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole={role}
      accessibilityLabel={`${perfume.name} by ${perfume.house.name}${rank != null ? `, ranked ${rank}` : ''}${score != null ? `, score ${score.toFixed(1)}` : ''}`}
      style={({ pressed }) => [styles.row, divider && styles.divider, pressed && styles.pressed]}
    >
      {rank != null ? (
        <Text style={styles.rank} numberOfLines={1} allowFontScaling={false}>
          {rank}
        </Text>
      ) : null}
      <PerfumeImage perfume={perfume} size={52} height={64} tile />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {perfume.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {metaLine}
        </Text>
        {detailLine ? (
          <Text style={[styles.meta, detail === undefined && styles.accords]} numberOfLines={1}>
            {detailLine}
          </Text>
        ) : null}
      </View>
      {trailing !== undefined ? (
        trailing
      ) : (
        <View style={styles.right}>
          {hasScore ? (
            <ScoreRing score={score} size="m" count={scoreCount} />
          ) : showRating && perfume.rating != null ? (
            <View style={styles.rating} accessibilityLabel={`Rated ${perfume.rating.toFixed(1)} out of 5`}>
              <Icon name="star" size={11} color={t.colors.accent} />
              <Text style={styles.ratingText}>{perfume.rating.toFixed(1)}</Text>
            </View>
          ) : null}
          {hasActions ? (
            <View style={styles.actions}>
              {onAdd ? <RowAction icon={added ? 'checkmark-circle' : 'add-circle-outline'} label={added ? 'Ranked' : 'Rank'} active={added} onPress={onAdd} /> : null}
              {onBookmark ? <RowAction icon={bookmarked ? 'bookmark' : 'bookmark-outline'} label={bookmarked ? 'Saved' : 'Save'} active={bookmarked} onPress={onBookmark} /> : null}
            </View>
          ) : !hasScore && !showRating && chevron && onPress ? (
            <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

function RowAction({ icon, label, active, onPress }: { icon: IconName; label: string; active?: boolean; onPress: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => {
        haptic.light();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}
    >
      <Icon name={icon} size={22} color={active ? t.colors.accent : t.colors.ink2} />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    height: LIST_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    backgroundColor: t.colors.paper,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  pressed: {
    backgroundColor: t.colors.accentTint,
  },
  rank: {
    minWidth: 22,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: t.colors.muted,
    fontVariant: ['tabular-nums'],
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...t.type.title,
    color: t.colors.ink,
  },
  meta: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  accords: {
    textTransform: 'capitalize',
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    minWidth: 40,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  action: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    height: 24,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentTint,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: t.colors.accent,
  },
}));
