// Featured list (`/list/trending`, `/list/best-woody`, …): computed server-side; rows with rank,
// catalogue rating, ⊕ Rank and Save. "You've tried 3 of 25" under the header.
import { useCallback } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getFeaturedList } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Header } from '@/components/Header';
import { ListRow, LIST_ROW_HEIGHT } from '@/components/ListRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListSkeleton } from '@/components/StateViews';
import { usePerfumeActions } from '@/components/lists/usePerfumeActions';
import type { PerfumeWithMe } from '@/types/api';

export default function FeaturedListScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const styles = useStyles();
  const router = useRouter();
  const { rank, saveWant, saved } = usePerfumeActions();
  const list = useQuery({ queryKey: ['featuredList', slug], queryFn: () => getFeaturedList(slug), enabled: !!slug });

  const items = list.data?.items ?? [];
  const triedCount = items.filter((p) => p.me_status === 'tried').length;

  const renderItem = useCallback(
    ({ item, index }: { item: PerfumeWithMe; index: number }) => (
      <ListRow
        perfume={item}
        rank={index + 1}
        showRating
        onPress={() => router.push(`/perfume/${item.id}`)}
        onAdd={() => rank(item)}
        added={item.me_status === 'tried'}
        onBookmark={() => saveWant(item)}
        bookmarked={item.me_status === 'want' || saved.has(item.id)}
      />
    ),
    [router, rank, saveWant, saved]
  );

  return (
    <View style={styles.screen}>
      <Header title={list.data?.title ?? slug?.replace(/-/g, ' ') ?? 'List'} onBack={() => (router.canGoBack() ? router.back() : router.replace('/feed'))} subtitle={list.data?.subtitle ?? undefined} />
      {list.isPending ? (
        <ListSkeleton withRank withRing={false} />
      ) : list.isError ? (
        <ErrorView error={list.error} onRetry={list.refetch} />
      ) : items.length === 0 ? (
        <EmptyState icon="list-outline" title="Nothing here yet" body="This list fills up as people rank perfumes." actionLabel="Back to feed" onAction={() => router.replace('/feed')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ length: LIST_ROW_HEIGHT, offset: LIST_ROW_HEIGHT * index, index })}
          initialNumToRender={12}
          windowSize={7}
          refreshing={list.isRefetching}
          onRefresh={list.refetch}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.progress}>
              <Text style={styles.progressText}>
                You've tried <Text style={styles.progressStrong}>{triedCount}</Text> of {items.length}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${items.length ? Math.round((triedCount / items.length) * 100) : 0}%` }]} />
              </View>
            </View>
          }
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  list: {
    paddingBottom: 24,
  },
  progress: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  progressText: {
    ...t.type.body,
    color: t.colors.ink2,
  },
  progressStrong: {
    fontWeight: '700',
    color: t.colors.ink,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.paperDeep,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.accent,
  },
}));
