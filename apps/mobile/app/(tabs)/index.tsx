// Search — the default tab.
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { searchPerfumes } from '@/lib/api';
import { colors } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PerfumeRow } from '@/components/PerfumeRow';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateViews';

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

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['perfumes', debouncedQuery],
    queryFn: () => searchPerfumes({ q: debouncedQuery || undefined }),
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
        />
      </View>
      {isPending ? (
        <LoadingView />
      ) : isError ? (
        <ErrorView message={error.message} onRetry={refetch} />
      ) : data.length === 0 ? (
        <EmptyView
          title={debouncedQuery ? `Nothing for “${debouncedQuery}”` : 'No perfumes yet'}
          hint="Try another name or house."
        />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PerfumeRow perfume={item} onPress={() => router.push(`/perfume/${item.id}`)} />
          )}
          keyboardShouldPersistTaps="handled"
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
});
