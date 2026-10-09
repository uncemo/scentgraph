// Search — the default tab.
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchPerfumes } from '@/lib/api';
import { colors } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PerfumeRow } from '@/components/PerfumeRow';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';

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
  const debouncedQuery = useDebounced(query, 250);

  const { data, isPending, isError, error, refetch, isRefetching, isPlaceholderData } = useQuery({
    queryKey: ['perfumes', debouncedQuery],
    queryFn: () => searchPerfumes({ q: debouncedQuery || undefined }),
    // Keep the previous results on screen while the next query loads, so typing doesn't flash a spinner.
    placeholderData: keepPreviousData,
  });

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Search" subtitle="Find a fragrance to rank" />
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.search}
          placeholder="Perfume or house…"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
      {isPending ? (
        <ListSkeleton />
      ) : isError ? (
        <ErrorView message={error.message} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyView
          title={debouncedQuery ? `Nothing for “${debouncedQuery}”` : 'No perfumes yet'}
          hint={debouncedQuery ? 'Try another name or house.' : 'The catalogue is empty. Pull to refresh.'}
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PerfumeRow perfume={item} onPress={() => router.push(`/perfume/${item.id}`)} />
          )}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshing={isRefetching && !isPlaceholderData}
          onRefresh={refetch}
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
  searchWrap: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  search: {
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  list: {
    paddingBottom: 24,
  },
  stale: {
    opacity: 0.6,
  },
});
