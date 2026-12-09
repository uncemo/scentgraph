// Section title row + horizontal perfume carousel, used on Explore, perfume detail (Similar) and profile.
import { ReactNode } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { Icon } from '@/components/Icon';
import { PerfumeCard, PERFUME_CARD_GAP, PERFUME_CARD_WIDTH } from '@/components/PerfumeCard';
import { SkeletonBlock } from '@/components/StateViews';
import type { Perfume } from '@/types/api';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** "See all" style link on the right. */
  actionLabel?: string;
  onAction?: () => void;
  right?: ReactNode;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction, right }: SectionHeaderProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.head}>
      <View style={styles.headText}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${actionLabel}: ${title}`} style={styles.action}>
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Icon name="chevron-forward" size={14} color={t.colors.amber} />
        </Pressable>
      ) : null}
    </View>
  );
}

interface PerfumeCarouselProps extends SectionHeaderProps {
  perfumes: Perfume[] | undefined;
  loading?: boolean;
  /** Show #1, #2 … badges. */
  ranked?: boolean;
  /** Hide the whole section when there is nothing to show. */
  hideWhenEmpty?: boolean;
  cardWidth?: number;
}

export function PerfumeCarousel({ perfumes, loading, ranked, hideWhenEmpty = true, cardWidth = PERFUME_CARD_WIDTH, ...head }: PerfumeCarouselProps) {
  const styles = useStyles();
  if (!loading && (!perfumes || perfumes.length === 0) && hideWhenEmpty) return null;
  return (
    <View style={styles.section}>
      <SectionHeader {...head} />
      {loading || !perfumes ? (
        <View style={[styles.row, { gap: PERFUME_CARD_GAP }]}>
          {Array.from({ length: 3 }, (_, i) => (
            <View key={i} style={{ width: cardWidth, gap: 6 }}>
              <SkeletonBlock width={cardWidth} height={cardWidth * 1.1} radius={14} />
              <SkeletonBlock width={cardWidth * 0.5} height={10} style={{ marginTop: 6 }} />
              <SkeletonBlock width={cardWidth * 0.8} height={14} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={perfumes}
          keyExtractor={(p) => p.id}
          renderItem={({ item, index }) => <PerfumeCard perfume={item} width={cardWidth} rank={ranked ? index + 1 : undefined} />}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          ItemSeparatorComponent={() => <View style={{ width: PERFUME_CARD_GAP }} />}
          snapToInterval={cardWidth + PERFUME_CARD_GAP}
          decelerationRate="fast"
          snapToAlignment="start"
          initialNumToRender={4}
          getItemLayout={(_, index) => ({ length: cardWidth + PERFUME_CARD_GAP, offset: (cardWidth + PERFUME_CARD_GAP) * index, index })}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: {
    marginTop: t.spacing.l,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    marginBottom: 12,
  },
  headText: {
    flex: 1,
  },
  title: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: t.colors.muted,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
    paddingBottom: 2,
  },
  actionText: {
    fontFamily: t.fonts.serif,
    fontSize: 14,
    color: t.colors.amber,
  },
  row: {
    flexDirection: 'row',
    paddingHorizontal: t.spacing.gutter,
    gap: 0,
  },
}));
