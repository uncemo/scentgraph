// Top of the Feed (Beli home): search lookalike → Search, teal pill row, Featured lists carousel,
// then the "Your feed" section title. Rendered as the FlatList header.
import { FlatList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles } from '@/lib/theme';
import { SearchField } from '@/components/SearchField';
import { PillButton } from '@/components/PillButton';
import { FeaturedListCard, FEATURED_CARD_GAP, FEATURED_CARD_WIDTH } from '@/components/FeaturedListCard';
import { SectionHeader } from '@/components/Section';
import { SkeletonBlock } from '@/components/StateViews';
import type { FeaturedListSummary } from '@/types/api';

interface FeedTopProps {
  lists: FeaturedListSummary[] | undefined;
  listsLoading: boolean;
  /** Hide the "Your feed" title (empty feed renders its own state). */
  showFeedTitle?: boolean;
}

export function FeedTop({ lists, listsLoading, showFeedTitle = true }: FeedTopProps) {
  const styles = useStyles();
  const router = useRouter();
  const trending = lists?.find((l) => l.slug === 'trending');
  return (
    <View>
      <View style={styles.search}>
        <SearchField value="" onChangeText={() => {}} placeholder="Search a perfume, member, etc" onPress={() => router.navigate('/search')} />
      </View>
      <FlatList
        horizontal
        data={[
          { key: 'rank', label: 'Rank a perfume', icon: 'add-circle-outline' as const, onPress: () => router.push('/search?intent=rank') },
          { key: 'trending', label: 'Trending', icon: 'flame-outline' as const, onPress: () => router.push(trending ? `/list/${trending.slug}` : '/list/trending') },
          { key: 'recs', label: 'Recs for you', icon: 'sparkles-outline' as const, onPress: () => router.navigate('/lists?tab=recs') },
        ]}
        keyExtractor={(p) => p.key}
        renderItem={({ item }) => <PillButton label={item.label} icon={item.icon} size="sm" onPress={item.onPress} haptics={false} />}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pills}
        ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
        keyboardShouldPersistTaps="handled"
      />

      {listsLoading || (lists && lists.length > 0) ? (
        <View style={styles.section}>
          <SectionHeader title="Featured lists" subtitle="Curated from the whole catalogue" />
          {listsLoading || !lists ? (
            <View style={styles.carousel}>
              {Array.from({ length: 3 }, (_, i) => (
                <View key={i} style={{ width: FEATURED_CARD_WIDTH, gap: 6, marginRight: FEATURED_CARD_GAP }}>
                  <SkeletonBlock width={FEATURED_CARD_WIDTH} height={FEATURED_CARD_WIDTH * 0.72} radius={12} />
                  <SkeletonBlock width={FEATURED_CARD_WIDTH * 0.6} height={12} />
                </View>
              ))}
            </View>
          ) : (
            <FlatList
              horizontal
              data={lists}
              keyExtractor={(l) => l.slug}
              renderItem={({ item }) => <FeaturedListCard list={item} onPress={() => router.push(`/list/${item.slug}`)} />}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carousel}
              ItemSeparatorComponent={() => <View style={{ width: FEATURED_CARD_GAP }} />}
              snapToInterval={FEATURED_CARD_WIDTH + FEATURED_CARD_GAP}
              decelerationRate="fast"
              snapToAlignment="start"
              initialNumToRender={4}
              getItemLayout={(_, index) => ({ length: FEATURED_CARD_WIDTH + FEATURED_CARD_GAP, offset: (FEATURED_CARD_WIDTH + FEATURED_CARD_GAP) * index, index })}
            />
          )}
        </View>
      ) : null}

      {showFeedTitle ? (
        <View style={styles.feedTitle}>
          <Text style={styles.feedTitleText}>Your feed</Text>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  search: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 8,
    paddingBottom: 12,
  },
  pills: {
    paddingHorizontal: t.spacing.gutter,
    paddingBottom: 4,
  },
  section: {
    marginTop: 8,
  },
  carousel: {
    flexDirection: 'row',
    paddingHorizontal: t.spacing.gutter,
  },
  feedTitle: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 28,
    paddingBottom: 6,
  },
  feedTitleText: {
    ...t.type.h2,
    color: t.colors.ink,
  },
}));
