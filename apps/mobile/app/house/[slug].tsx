// House page (Beli): header with the house name, hero block (initial tile, name, perfume count),
// sort pills, rows with ⊕ Rank / Save, infinite paging.
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { getHouse, PAGE_SIZE } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { alpha, houseColor, lighten } from '@/constants/theme';
import { formatCount } from '@/lib/format';
import { Header } from '@/components/Header';
import { FilterPill, FilterPills } from '@/components/FilterPills';
import { ListRow } from '@/components/ListRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListFooterLoading, ListSkeleton, SkeletonBlock } from '@/components/StateViews';
import { usePerfumeActions } from '@/components/search/usePerfumeActions';
import type { House, Perfume, PerfumeSort } from '@/types/api';

const SORTS: { value: PerfumeSort; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'A–Z' },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export default function HousePage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const styles = useStyles();
  const router = useRouter();
  const actions = usePerfumeActions();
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
    ({ item }: { item: Perfume }) => (
      <ListRow
        perfume={item}
        meta={[item.concentration, item.year ? String(item.year) : null, item.gender ? item.gender.charAt(0).toUpperCase() + item.gender.slice(1) : null].filter(Boolean).join(' · ') || house?.name}
        showRating
        onPress={() => router.push(`/perfume/${item.id}`)}
        onAdd={() => actions.rank(item)}
        added={actions.isTried(item.id)}
        onBookmark={() => actions.toggleSave(item)}
        bookmarked={actions.isWanted(item.id)}
      />
    ),
    [router, actions, house?.name]
  );

  const hero = (
    <View>
      <HouseHero house={house} total={total} />
      <FilterPills>
        {SORTS.map((s) => (
          <FilterPill key={s.value} label={s.label} active={sort === s.value} onPress={() => setSort(s.value)} accessibilityLabel={`Sort by ${s.label}`} />
        ))}
      </FilterPills>
      <View style={styles.hairline} />
    </View>
  );

  return (
    <View style={styles.screen}>
      <Header title={house?.name ?? ' '} subtitle={total != null ? `${formatCount(total)} ${total === 1 ? 'perfume' : 'perfumes'}` : undefined} onBack />

      {q.isPending ? (
        <View>
          {hero}
          <ListSkeleton />
        </View>
      ) : q.isError ? (
        <ErrorView error={q.error} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListHeaderComponent={hero}
          ListEmptyComponent={<EmptyState compact icon="business-outline" title="No perfumes listed" body="This house has nothing in the catalogue yet." />}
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

function HouseHero({ house, total }: { house: House | undefined; total: number | null }) {
  const t = useTheme();
  const styles = useStyles();
  if (!house) {
    return (
      <View style={styles.hero}>
        <SkeletonBlock width={64} height={64} radius={16} />
        <View style={styles.heroText}>
          <SkeletonBlock width={160} height={22} />
          <SkeletonBlock width={90} height={13} style={{ marginTop: 8 }} />
        </View>
      </View>
    );
  }
  const tint = houseColor(house.name);
  return (
    <View style={styles.hero}>
      <View style={[styles.tile, { backgroundColor: t.isDark ? alpha(tint, 0.3) : lighten(tint, 0.78) }]} accessibilityLabel={`${house.name} mark`}>
        <Text style={[styles.tileText, { color: t.isDark ? lighten(tint, 0.4) : tint }]} allowFontScaling={false}>
          {initials(house.name)}
        </Text>
      </View>
      <View style={styles.heroText}>
        <Text style={styles.heroName} accessibilityRole="header">
          {house.name}
        </Text>
        <Text style={styles.heroMeta}>{total != null ? `${formatCount(total)} ${total === 1 ? 'perfume' : 'perfumes'} in the catalogue` : ' '}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 16,
    paddingBottom: 12,
  },
  tile: {
    width: 64,
    height: 64,
    borderRadius: t.radius.l,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  heroText: {
    flex: 1,
  },
  heroName: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  heroMeta: {
    ...t.type.meta,
    color: t.colors.muted,
    marginTop: 2,
  },
  hairline: {
    height: 1,
    backgroundColor: t.colors.hairline,
    marginTop: 6,
  },
  list: {
    paddingBottom: 24,
  },
}));
