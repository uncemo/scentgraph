// Explore — the default tab. Discover sections when the search is empty; filtered,
// infinitely scrolling results when there is a query or an active filter.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { getDiscover, PAGE_SIZE, searchPerfumes } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { useDebounced } from '@/lib/hooks';
import { clearRecentSearches, getRecentSearches, pushRecentSearch } from '@/lib/storage';
import { EMPTY_FILTERS, Filters, SORTS, activeFilterCount, filterChips, hasAnyFilter, toQuery } from '@/lib/filters';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchField } from '@/components/SearchField';
import { PerfumeRow, PERFUME_ROW_HEIGHT } from '@/components/PerfumeRow';
import { Chip, formatCount } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/Button';
import { PerfumeCarousel } from '@/components/Section';
import { FiltersSheet } from '@/components/FiltersSheet';
import { ActionSheet } from '@/components/Sheet';
import { EmptyView, ErrorView, ListFooterLoading, ListSkeleton } from '@/components/StateViews';
import { Button } from '@/components/Button';
import type { Perfume } from '@/types/api';

export default function ExploreScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const debouncedQuery = useDebounced(query.trim(), 250);
  const searching = debouncedQuery.length > 0 || hasAnyFilter(filters);

  useEffect(() => {
    getRecentSearches().then(setRecent);
  }, []);

  // Remember a search once the user has settled on it for a bit.
  useEffect(() => {
    if (debouncedQuery.length < 2) return;
    const timer = setTimeout(() => pushRecentSearch(debouncedQuery).then(setRecent), 1500);
    return () => clearTimeout(timer);
  }, [debouncedQuery]);

  const params = useMemo(() => toQuery(filters, debouncedQuery), [filters, debouncedQuery]);

  const results = useInfiniteQuery({
    queryKey: ['perfumes', params],
    queryFn: ({ pageParam }) => searchPerfumes({ ...params, limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.next_offset ?? undefined,
    placeholderData: keepPreviousData,
    enabled: searching,
  });
  const items = useMemo(() => results.data?.pages.flatMap((p) => p.items) ?? [], [results.data]);
  const total = results.data?.pages[0]?.total ?? null;

  const discover = useQuery({ queryKey: ['discover'], queryFn: getDiscover, staleTime: 5 * 60_000, enabled: !searching });

  const chips = filterChips(filters);
  const filterCount = activeFilterCount(filters);
  const sortLabel = SORTS.find((s) => s.value === (filters.sort ?? (debouncedQuery ? 'relevance' : 'popular')))?.label ?? 'Sort';

  const renderItem = useCallback(
    ({ item }: { item: Perfume }) => <PerfumeRow perfume={item} showRating onPress={() => router.push(`/perfume/${item.id}`)} />,
    [router]
  );

  const header = (
    <ScreenHeader
      title="Explore"
      subtitle={searching ? (total != null ? `${formatCount(total)} ${total === 1 ? 'match' : 'matches'}` : 'Searching…') : 'Find your next fragrance'}
      right={
        <View style={styles.filterBtnWrap}>
          <IconButton icon="options-outline" tone={filterCount ? 'amber' : 'card'} onPress={() => setFiltersOpen(true)} accessibilityLabel={`Filters${filterCount ? `, ${filterCount} active` : ''}`} />
          {filterCount ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{filterCount}</Text>
            </View>
          ) : null}
        </View>
      }
    >
      <SearchField ref={inputRef} value={query} onChangeText={setQuery} placeholder="Perfume, house or note" onSubmitEditing={() => debouncedQuery && pushRecentSearch(debouncedQuery).then(setRecent)} />
    </ScreenHeader>
  );

  return (
    <View style={styles.screen}>
      {header}

      {searching ? (
        <>
          <View style={styles.resultsBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              <Chip
                label={sortLabel}
                icon="swap-vertical-outline"
                outlined
                onPress={() => setSortOpen(true)}
                accessibilityLabel={`Sort: ${sortLabel}`}
              />
              {chips.map((c) => (
                <Chip key={c.key} label={c.label} selected trailingIcon="close" onPress={() => setFilters((f) => c.remove(f))} accessibilityLabel={`Remove filter ${c.label}`} />
              ))}
              {filterCount > 1 ? <Chip label="Clear all" outlined onPress={() => setFilters(EMPTY_FILTERS)} /> : null}
            </ScrollView>
          </View>

          {results.isPending ? (
            <ListSkeleton />
          ) : results.isError ? (
            <ErrorView error={results.error} onRetry={results.refetch} />
          ) : items.length === 0 ? (
            <EmptyView
              icon="search-outline"
              title={debouncedQuery ? `Nothing for “${debouncedQuery}”` : 'No perfumes match'}
              hint={filterCount ? 'Try removing a filter or two.' : 'Check the spelling, or try the house name.'}
              action={filterCount ? <Button label="Clear filters" variant="secondary" size="md" onPress={() => setFilters(EMPTY_FILTERS)} /> : undefined}
            />
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              getItemLayout={(_, index) => ({ length: PERFUME_ROW_HEIGHT, offset: PERFUME_ROW_HEIGHT * index, index })}
              initialNumToRender={12}
              windowSize={7}
              removeClippedSubviews
              ListHeaderComponent={
                total != null ? (
                  <Text style={styles.resultLabel} accessibilityLiveRegion="polite">
                    {formatCount(total)} {total === 1 ? 'perfume' : 'perfumes'}
                  </Text>
                ) : null
              }
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              refreshing={results.isRefetching && !results.isFetchingNextPage && !results.isPlaceholderData}
              onRefresh={results.refetch}
              onEndReached={() => {
                if (results.hasNextPage && !results.isFetchingNextPage && !results.isPlaceholderData) results.fetchNextPage();
              }}
              onEndReachedThreshold={0.6}
              ListFooterComponent={<ListFooterLoading visible={results.isFetchingNextPage} />}
              style={results.isPlaceholderData && styles.stale}
              contentContainerStyle={styles.list}
            />
          )}
        </>
      ) : (
        <ScrollView
          contentContainerStyle={styles.discover}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={discover.isRefetching} onRefresh={discover.refetch} tintColor={t.colors.amber} />}
        >
          {recent.length > 0 ? (
            <View style={styles.recent}>
              <View style={styles.recentHead}>
                <Text style={styles.recentTitle}>Recent</Text>
                <Pressable
                  onPress={() => clearRecentSearches().then(() => setRecent([]))}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Clear recent searches"
                >
                  <Text style={styles.recentClear}>Clear</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {recent.map((r) => (
                  <Chip key={r} label={r} icon="time-outline" outlined onPress={() => setQuery(r)} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          {discover.isError ? (
            <ErrorView compact error={discover.error} onRetry={discover.refetch} />
          ) : (
            <>
              <PerfumeCarousel title="Trending" subtitle="Most ranked this month" perfumes={discover.data?.trending} loading={discover.isPending} ranked />
              <PerfumeCarousel title="Top rated" subtitle="Community favourites" perfumes={discover.data?.top_rated} loading={discover.isPending} />
              <PerfumeCarousel title="New releases" subtitle="Fresh from the houses" perfumes={discover.data?.new_releases} loading={discover.isPending} />
              {(discover.data?.accords ?? []).map((row) => (
                <PerfumeCarousel
                  key={row.accord}
                  title={`Smells like ${row.accord}`}
                  perfumes={row.perfumes}
                  actionLabel="See all"
                  onAction={() => setFilters({ ...EMPTY_FILTERS, accord: row.accord })}
                />
              ))}
              {!discover.isPending &&
              discover.data &&
              discover.data.trending.length + discover.data.top_rated.length + discover.data.new_releases.length === 0 ? (
                <EmptyView compact icon="compass-outline" title="Nothing to discover yet" hint="Search for a perfume or house above." />
              ) : null}
            </>
          )}

          <View style={styles.browse}>
            <Text style={styles.browseTitle}>Browse</Text>
            <View style={styles.browseGrid}>
              <BrowseTile icon="business-outline" label="Houses" onPress={() => setFiltersOpen(true)} />
              <BrowseTile icon="female-outline" label="Feminine" onPress={() => setFilters({ ...EMPTY_FILTERS, gender: 'feminine' })} />
              <BrowseTile icon="male-outline" label="Masculine" onPress={() => setFilters({ ...EMPTY_FILTERS, gender: 'masculine' })} />
              <BrowseTile icon="people-outline" label="Unisex" onPress={() => setFilters({ ...EMPTY_FILTERS, gender: 'unisex' })} />
              <BrowseTile icon="time-outline" label="This decade" onPress={() => setFilters({ ...EMPTY_FILTERS, yearFrom: 2020, yearTo: null, sort: 'newest' })} />
              <BrowseTile icon="people-circle-outline" label="People" onPress={() => router.push('/users')} />
            </View>
          </View>
        </ScrollView>
      )}

      <FiltersSheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} value={filters} onApply={setFilters} hasQuery={debouncedQuery.length > 0} />
      <ActionSheet
        visible={sortOpen}
        onClose={() => setSortOpen(false)}
        title="Sort by"
        actions={SORTS.filter((s) => !s.needsQuery || debouncedQuery.length > 0).map((s) => ({
          label: s.label,
          icon: s.value === (filters.sort ?? (debouncedQuery ? 'relevance' : 'popular')) ? 'checkmark-circle' : 'ellipse-outline',
          onPress: () => setFilters((f) => ({ ...f, sort: s.value })),
        }))}
      />
    </View>
  );
}

function BrowseTile({ icon, label, onPress }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; onPress: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.tile, pressed && { backgroundColor: t.colors.amberTint }]}>
      <Icon name={icon} size={20} color={t.colors.amber} />
      <Text style={styles.tileLabel}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  filterBtnWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: t.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: t.colors.onInk,
  },
  resultsBar: {
    paddingBottom: 4,
  },
  chips: {
    paddingHorizontal: t.spacing.gutter,
    gap: 8,
    paddingBottom: 4,
    alignItems: 'center',
  },
  resultLabel: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 8,
    paddingBottom: 6,
    ...t.type.eyebrow,
    color: t.colors.muted,
  },
  list: {
    paddingBottom: 24,
  },
  stale: {
    opacity: 0.6,
  },
  discover: {
    paddingBottom: 32,
  },
  recent: {
    marginTop: 4,
  },
  recentHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: t.spacing.gutter,
    marginBottom: 8,
  },
  recentTitle: {
    ...t.type.eyebrow,
    color: t.colors.muted,
  },
  recentClear: {
    fontSize: 13,
    color: t.colors.amber,
  },
  browse: {
    marginTop: t.spacing.xl,
    paddingHorizontal: t.spacing.gutter,
  },
  browseTitle: {
    ...t.type.h2,
    color: t.colors.ink,
    marginBottom: 12,
  },
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: t.radius.m,
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    flexGrow: 1,
    flexBasis: '45%',
  },
  tileLabel: {
    fontFamily: t.fonts.serif,
    fontSize: 15,
    color: t.colors.ink,
  },
}));
