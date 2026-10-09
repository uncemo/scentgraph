import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyPerfumes, removeMyPerfume } from '@/lib/api';
import { colors } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PerfumeRow } from '@/components/PerfumeRow';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import type { PerfumeStatus, UserPerfume } from '@/types/api';

export default function MyPerfumes() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<PerfumeStatus>('tried');

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['myPerfumes', status],
    queryFn: () => getMyPerfumes(status),
  });

  const removeMutation = useMutation({
    mutationFn: removeMyPerfume,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  function remove(item: UserPerfume) {
    removeMutation.mutate(item.perfume.id, {
      onSuccess: () => toast.show(`Removed ${item.perfume.name}`),
      onError: (e) => toast.error(`Could not remove: ${e.message}`, { action: { label: 'Retry', onPress: () => remove(item) } }),
    });
  }

  async function rerank(item: UserPerfume) {
    // Re-ranking = remove from the list, then run the normal tried flow.
    try {
      await removeMutation.mutateAsync(item.perfume.id);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Unknown error';
      toast.error(`Could not start re-rank: ${message}`, { action: { label: 'Retry', onPress: () => rerank(item) } });
      return;
    }
    router.push({
      pathname: '/rank',
      params: { perfumeId: item.perfume.id, perfumeName: item.perfume.name },
    });
  }

  function handleLongPress(item: UserPerfume) {
    const actions =
      item.status === 'tried'
        ? [
            { text: 'Re-rank', onPress: () => rerank(item) },
            { text: 'Remove', style: 'destructive' as const, onPress: () => remove(item) },
          ]
        : [{ text: 'Remove from wants', style: 'destructive' as const, onPress: () => remove(item) }];
    Alert.alert(item.perfume.name, undefined, [...actions, { text: 'Cancel', style: 'cancel' }]);
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title="My Perfumes" subtitle="Long-press a perfume to re-rank or remove" />
      <SegmentedControl
        options={[
          { value: 'tried', label: 'Tried' },
          { value: 'want', label: 'Want' },
        ]}
        value={status}
        onChange={setStatus}
      />
      <View style={styles.list}>
        {isPending ? (
          <ListSkeleton withRank={status === 'tried'} />
        ) : isError ? (
          <ErrorView message={error.message} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyView
            title={status === 'tried' ? 'Nothing ranked yet' : 'No wants yet'}
            hint={
              status === 'tried'
                ? 'Search for a perfume you know and mark it Tried.'
                : 'Mark perfumes you want to try from their detail page.'
            }
          />
        ) : (
          <FlatList
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <PerfumeRow
                perfume={item.perfume}
                rank={status === 'tried' ? (item.rank_position ?? undefined) : undefined}
                score={status === 'tried' ? item.score : undefined}
                onPress={() => router.push(`/perfume/${item.perfume.id}`)}
                onLongPress={() => handleLongPress(item)}
              />
            )}
            refreshing={isRefetching}
            onRefresh={refetch}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  list: {
    flex: 1,
    marginTop: 12,
  },
  listContent: {
    paddingBottom: 24,
  },
});
