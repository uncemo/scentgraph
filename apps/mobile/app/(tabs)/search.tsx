// Search tab (Beli): autofocused field, filter pills, results as rows with ⊕ Rank / Save, infinite
// paging. With no query: recent searches, then Trending and Top rated rows from the featured lists.
// Opened with ?intent=rank (Feed → "Rank a perfume") it shows a "Pick a perfume to rank" hint.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { getFeaturedList, PAGE_SIZE, searchPerfumes } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { useDebounced } from '@/lib/hooks';
import { formatCount } from '@/lib/format';
import { clearRecentSearches, getRecentSearches, pushRecentSearch } from '@/lib/storage';
import { EMPTY_FILTERS, Filters, activeFilterCount, hasAnyFilter, toQuery } from '@/lib/filters';
import { Header } from '@/components/Header';
import { SearchField } from '@/components/SearchField';
import { ListRow, LIST_ROW_HEIGHT } from '@/components/ListRow';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { SectionHeader } from '@/components/Section';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListFooterLoading, ListSkeleton } from '@/components/StateViews';
import { SearchFilterBar } from '@/components/search/SearchFilterBar';
import { usePerfumeActions } from '@/components/search/usePerfumeActions';
import type { Perfume } from '@/types/api';

const DISCOVER_ROWS = 6;

export default function SearchScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ intent?: string; q?: string; accord?: string; house?: string }>();
  const rankIntent = params.intent === 'rank';
  const inputRef = useRef<TextInput>(null);
  const [query, setQuery] = useState(params.q ?? '');
  const [filters, setFilters] = useState<Filters>(() => ({ ...EMPTY_FILTERS, accord: params.accord ?? null }));
  const [recent, setRecent] = useState<string[]>([]);
  const debouncedQuery = useDebounced(query.trim(), 250);
  const searching = debouncedQuery.length > 0 || hasAnyFilter(filters);
  const actions = usePerfumeActions();

  // Deep links (/search?q=…&accord=…) update the field when they change.
  useEffect(() => {
    if (params.q != null) setQuery(params.q);
  }, [params.q]);
  useEffect(() => {
    if (params.accord != null) setFilters((f) => ({ ...f, accord: params.accord ?? null }));
  }, [params.accord]);

  useEffect(() => {
    getRecentSearches().then(setRecent);
  }, []);

  // Beli focuses the field when the tab opens; we skip it when the user already has results.
  useFocusEffect(
    useCallback(() => {
      if (query.length > 0) return;
      const timer = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Remember a search once the user has settled on it.
  useEffect(() => {
    if (debouncedQuery.length < 2) return;
    const timer = setTimeout(() => pushRecentSearch(debouncedQuery).then(setRecent), 1500);
    return () => clearTimeout(timer);
  }, [debouncedQuery]);

  const queryParams = useMemo(() => toQuery(filters, debouncedQuery), [filters, debouncedQuery]);

  const results = useInfiniteQuery({
    queryKey: ['perfumes', queryParams],
    queryFn: ({ pageParam }) => searchPerfumes({ ...queryParams, limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.next_offset ?? undefined,
    placeholderData: keepPreviousData,
    enabled: searching,
  });
  const items = useMemo(() => results.data?.pages.flatMap((p) => p.items) ?? [], [results.data]);
  const total = results.data?.pages[0]?.total ?? null;
  const filterCount = activeFilterCount(filters);

  const trending = useQuery({ queryKey: ['featuredList', 'trending'], queryFn: () => getFeaturedList('trending'), staleTime: 5 * 60_000, enabled: !searching });
  const topRated = useQuery({ queryKey: ['featuredList', 'top-rated'], queryFn: () => getFeaturedList('top-rated'), staleTime: 5 * 60_000, enabled: !searching });

  const renderRow = useCallback(
    (item: Perfume, rank?: number) => (
      <ListRow
        perfume={item}
        rank={rank}
        showRating
        onPress={() => router.push(`/perfume/${item.id}`)}
        onAdd={() => actions.rank(item)}
        added={actions.isTried(item.id)}
        onBookmark={() => actions.toggleSave(item)}
        bookmarked={actions.isWanted(item.id)}
      />
    ),
    [router, actions]
  );
  const renderItem = useCallback(({ item }: { item: Perfume }) => renderRow(item), [renderRow]);

  function clearAll() {
    setQuery('');
    setFilters(EMPTY_FILTERS);
  }

  return (
    <View style={styles.screen}>
      <Header title="Search" border>
        <View style={styles.fieldWrap}>
          <SearchField
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            placeholder="Search a perfume, house, note…"
            autoFocus
            onSubmitEditing={() => debouncedQuery && pushRecentSearch(debouncedQuery).then(setRecent)}
          />
          {rankIntent ? (
            <View style={styles.hint} accessibilityLiveRegion="polite">
              <Icon name="add-circle-outline" size={16} color={t.colors.accent} />
              <Text style={styles.hintText}>Pick a perfume to rank</Text>
            </View>
          ) : null}
        </View>
        <SearchFilterBar filters={filters} onChange={setFilters} hasQuery={debouncedQuery.length > 0} resultCount={searching ? total : null} />
      </Header>

      {searching ? (
        results.isPending ? (
          <ListSkeleton />
        ) : results.isError ? (
          <ErrorView error={results.error} onRetry={results.refetch} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title={debouncedQuery ? `Nothing for “${debouncedQuery}”` : 'No perfumes match'}
            body={filterCount ? 'Try removing a filter or two.' : 'Check the spelling, or try the house name.'}
            action={filterCount ? <PillButton label="Clear filters" variant="outlined" onPress={() => setFilters(EMPTY_FILTERS)} /> : undefined}
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            getItemLayout={(_, index) => ({ length: LIST_ROW_HEIGHT, offset: LIST_ROW_HEIGHT * index + RESULT_LABEL_HEIGHT, index })}
            initialNumToRender={12}
            windowSize={7}
            removeClippedSubviews
            ListHeaderComponent={
              <View style={styles.resultLabelRow}>
                <Text style={styles.resultLabel} accessibilityLiveRegion="polite">
                  {total != null ? `${formatCount(total)} ${total === 1 ? 'perfume' : 'perfumes'}` : 'Searching…'}
                </Text>
                {debouncedQuery || filterCount ? (
                  <Pressable onPress={clearAll} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search and filters">
                    <Text style={styles.link}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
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
        )
      ) : (
        <ScrollView
          contentContainerStyle={styles.discover}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={(trending.isRefetching || topRated.isRefetching) && !trending.isPending}
              onRefresh={() => {
                trending.refetch();
                topRated.refetch();
              }}
              tintColor={t.colors.accent}
            />
          }
        >
          {recent.length > 0 ? (
            <View style={styles.recent}>
              <View style={styles.recentHead}>
                <Text style={styles.recentTitle}>Recent</Text>
                <Pressable onPress={() => clearRecentSearches().then(() => setRecent([]))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear recent searches">
                  <Text style={styles.link}>Clear</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
                {recent.map((r) => (
                  <Chip key={r} label={r} icon="time-outline" outlined onPress={() => setQuery(r)} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <DiscoverRows
            title="Trending"
            subtitle={trending.data?.subtitle ?? 'Most ranked in the last 30 days'}
            perfumes={trending.data?.items}
            loading={trending.isPending}
            error={trending.isError ? trending.error : undefined}
            onRetry={trending.refetch}
            renderRow={renderRow}
            ranked
          />
          <DiscoverRows
            title="Top rated"
            subtitle={topRated.data?.subtitle ?? "The community's highest-rated perfumes"}
            perfumes={topRated.data?.items}
            loading={topRated.isPending}
            error={topRated.isError ? topRated.error : undefined}
            onRetry={topRated.refetch}
            renderRow={renderRow}
          />
        </ScrollView>
      )}
    </View>
  );
}

const RESULT_LABEL_HEIGHT = 36;

function DiscoverRows({
  title,
  subtitle,
  perfumes,
  loading,
  error,
  onRetry,
  renderRow,
  ranked,
}: {
  title: string;
  subtitle?: string;
  perfumes: Perfume[] | undefined;
  loading: boolean;
  error?: unknown;
  onRetry: () => void;
  renderRow: (p: Perfume, rank?: number) => React.ReactNode;
  ranked?: boolean;
}) {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  if (!loading && !error && (!perfumes || perfumes.length === 0)) return null;
  const visible = expanded ? perfumes : perfumes?.slice(0, DISCOVER_ROWS);
  const more = (perfumes?.length ?? 0) - DISCOVER_ROWS;
  return (
    <View style={styles.section}>
      <SectionHeader title={title} subtitle={subtitle} />
      {loading ? (
        <ListSkeleton rows={3} withRank={ranked} withRing={false} />
      ) : error ? (
        <ErrorView compact error={error} onRetry={onRetry} />
      ) : (
        <>
          {visible?.map((p, i) => <View key={p.id}>{renderRow(p, ranked ? i + 1 : undefined)}</View>)}
          {more > 0 ? (
            <Pressable onPress={() => setExpanded((v) => !v)} accessibilityRole="button" accessibilityLabel={expanded ? `Show fewer ${title.toLowerCase()}` : `Show all ${title.toLowerCase()}`} style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}>
              <Text style={styles.moreText}>{expanded ? 'Show fewer' : `Show all ${perfumes!.length}`}</Text>
              <Icon name={expanded ? 'chevron-up' : 'chevron-forward'} size={16} color={styles.moreText.color} />
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  fieldWrap: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 8,
  },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    height: 28,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.accentTint,
  },
  hintText: {
    ...t.type.meta,
    fontWeight: '600',
    color: t.colors.accent,
  },
  resultLabelRow: {
    height: RESULT_LABEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.spacing.gutter,
  },
  resultLabel: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  link: {
    ...t.type.meta,
    fontWeight: '600',
    color: t.colors.accent,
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
    marginTop: 12,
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
  chips: {
    paddingHorizontal: t.spacing.gutter,
    gap: 8,
    paddingBottom: 4,
    alignItems: 'center',
  },
  section: {
    marginTop: t.spacing.l,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    marginHorizontal: t.spacing.gutter,
  },
  pressed: {
    opacity: 0.7,
  },
  moreText: {
    ...t.type.body,
    fontWeight: '600',
    color: t.colors.accent,
  },
}));
