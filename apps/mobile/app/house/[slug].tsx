// House page: header with perfume count, sortable paged list.
import { useCallback, useState } from 'react';
import { FlatList, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { getHouse, PAGE_SIZE } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { IconButton } from '@/components/Button';
import { Chip, formatCount } from '@/components/Chip';
import { Bottle } from '@/components/Bottle';
import { PerfumeRow, PERFUME_ROW_HEIGHT } from '@/components/PerfumeRow';
import { EmptyView, ErrorView, ListFooterLoading, ListSkeleton } from '@/components/StateViews';
import type { Perfume, PerfumeSort } from '@/types/api';

const SORTS: { value: PerfumeSort; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'A–Z' },
];

export default function HousePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const styles = useStyles();
  const router = useRouter();
  const [sort, setSort] = useState<PerfumeSort>('popular');

  const q = useInfiniteQuery({
    queryKey: ['house', slug, sort],
    queryFn: ({ pageParam }) => getHouse(slug, { sort, limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.perfumes.next_offset ?? undefined,
    placeholderData: keepPreviousData,
  });

  const house = q.data?.pages[0]?.house;
  const items = q.data?.pages.flatMap((p) => p.perfumes.items) ?? [];
  const total = q.data?.pages[0]?.perfumes.total ?? house?.perfume_count ?? null;

  const renderItem = useCallback(
    ({ item }: { item: Perfume }) => <PerfumeRow perfume={item} subtitle={[item.year, item.concentration].filter(Boolean).join(' · ') || undefined} showRating onPress={() => router.push(`/perfume/${item.id}`)} />,
    [router]
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        compact
        title={house?.name ?? ' '}
        subtitle={total != null ? `${formatCount(total)} ${total === 1 ? 'perfume' : 'perfumes'}` : undefined}
        left={<IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />}
        right={house ? <Bottle houseName={house.name} size={30} /> : null}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {SORTS.map((s) => (
            <Chip key={s.value} label={s.label} selected={sort === s.value} onPress={() => setSort(s.value)} />
          ))}
        </ScrollView>
      </ScreenHeader>

      {q.isPending ? (
        <ListSkeleton />
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={q.refetch} />
      ) : items.length === 0 ? (
        <EmptyView icon="business-outline" title="No perfumes listed" hint="This house has nothing in the catalogue yet." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ length: PERFUME_ROW_HEIGHT, offset: PERFUME_ROW_HEIGHT * index, index })}
          initialNumToRender={12}
          windowSize={7}
          removeClippedSubviews
          refreshing={q.isRefetching && !q.isFetchingNextPage && !q.isPlaceholderData}
          onRefresh={q.refetch}
          onEndReached={() => {
            if (q.hasNextPage && !q.isFetchingNextPage && !q.isPlaceholderData) q.fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
          ListFooterComponent={<ListFooterLoading visible={q.isFetchingNextPage} />}
          style={q.isPlaceholderData && { opacity: 0.6 }}
          contentContainerStyle={styles.list}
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
  chips: {
    gap: 8,
    paddingRight: t.spacing.gutter,
  },
  list: {
    paddingTop: 4,
    paddingBottom: 24,
  },
}));
