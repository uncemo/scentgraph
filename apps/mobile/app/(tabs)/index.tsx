// Search — the default tab.
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { searchPerfumes } from '@/lib/api';
import { colors, radius } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PerfumeRow } from '@/components/PerfumeRow';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { EmptyView, ErrorView, ListFooterLoading, ListSkeleton } from '@/components/StateViews';

const PAGE_SIZE = 30;

function useDebounced(value: string, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const debouncedQuery = useDebounced(query.trim(), 250);

  const {
    data: pages,
    isPending,
    isError,
    error,
    refetch,
    isRefetching,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['perfumes', debouncedQuery],
    queryFn: ({ pageParam }) => searchPerfumes({ q: debouncedQuery || undefined, limit: PAGE_SIZE, offset: pageParam }),
    initialPageParam: 0,
    // Offset paging: a short page means we've reached the end of the catalogue.
    getNextPageParam: (lastPage, allPages) => (lastPage.length < PAGE_SIZE ? undefined : allPages.length * PAGE_SIZE),
    // Keep the previous results on screen while the next query loads, so typing doesn't flash a spinner.
    placeholderData: keepPreviousData,
  });
  const data = useMemo(() => pages?.pages.flat() ?? [], [pages]);

  // Houses present in the current result set, as quick filters.
  const houses = useMemo(() => {
    const seen = new Map<string, number>();
    for (const p of data) seen.set(p.house.name, (seen.get(p.house.name) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [data]);

  // While more pages exist we only know a lower bound, hence the "+".
  const count = `${data.length}${hasNextPage ? '+' : ''}`;
  const resultLabel =
    pages == null ? null : debouncedQuery ? `${count} ${data.length === 1 && !hasNextPage ? 'match' : 'matches'}` : `${count} perfumes`;

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Search" subtitle="Find a fragrance to rank">
        <View style={[styles.searchField, focused && styles.searchFieldFocused]}>
          <Icon name="search" size={18} color={focused ? colors.amber : colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Perfume or house"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
              <Icon name="close-circle" size={18} color={colors.hairlineStrong} />
            </Pressable>
          ) : null}
        </View>
      </ScreenHeader>

      {isPending ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorView message={error.message} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyView
          icon="search-outline"
          title={debouncedQuery ? `Nothing for “${debouncedQuery}”` : 'No perfumes yet'}
          hint={debouncedQuery ? 'Try another name or house.' : 'The catalogue is empty. Pull to refresh.'}
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <PerfumeRow perfume={item} onPress={() => router.push(`/perfume/${item.id}`)} />}
          ListHeaderComponent={
            <View>
              {houses.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chips}
                  keyboardShouldPersistTaps="handled"
                >
                  {houses.map((h) => (
                    <Chip key={h} label={h} selected={debouncedQuery.toLowerCase() === h.toLowerCase()} onPress={() => setQuery(query.toLowerCase() === h.toLowerCase() ? '' : h)} />
                  ))}
                </ScrollView>
              ) : null}
              {resultLabel ? <Text style={styles.resultLabel}>{resultLabel}</Text> : null}
            </View>
          }
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={isRefetching && !isFetchingNextPage && !isPlaceholderData}
          onRefresh={refetch}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage && !isPlaceholderData) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={<ListFooterLoading visible={isFetchingNextPage} />}
          style={isPlaceholderData && styles.stale}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
    borderRadius: radius.m,
    paddingHorizontal: 14,
    height: 50,
  },
  searchFieldFocused: {
    borderColor: colors.amber,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 0,
  },
  chips: {
    paddingHorizontal: 20,
    gap: 8,
    paddingBottom: 4,
  },
  resultLabel: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  list: {
    paddingBottom: 24,
  },
  stale: {
    opacity: 0.6,
  },
});
