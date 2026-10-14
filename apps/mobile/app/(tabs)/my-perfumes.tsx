import { useState } from 'react';
import { Alert, FlatList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyPerfumes, removeMyPerfume } from '@/lib/api';
import { colors } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PerfumeRow } from '@/components/PerfumeRow';
import { Button, IconButton } from '@/components/Button';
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

  function openActions(item: UserPerfume) {
    const actions =
      item.status === 'tried'
        ? [
            { text: 'Re-rank', onPress: () => rerank(item) },
            { text: 'Remove from list', style: 'destructive' as const, onPress: () => remove(item) },
          ]
        : [
            { text: "I've tried it", onPress: () => rerank(item) },
            { text: 'Remove from wants', style: 'destructive' as const, onPress: () => remove(item) },
          ];
    Alert.alert(item.perfume.name, item.perfume.house.name, [...actions, { text: 'Cancel', style: 'cancel' }]);
  }

  const subtitle =
    data == null ? undefined : status === 'tried' ? `${data.length} ranked` : `${data.length} to try`;

  return (
    <View style={styles.screen}>
      <ScreenHeader title="My Perfumes" subtitle={subtitle ?? ' '}>
        <SegmentedControl
          options={[
            { value: 'tried', label: 'Ranked' },
            { value: 'want', label: 'Want to try' },
          ]}
          value={status}
          onChange={setStatus}
        />
      </ScreenHeader>
      <View style={styles.list}>
        {isPending ? (
          <ListSkeleton withRank={status === 'tried'} />
        ) : isError ? (
          <ErrorView message={error.message} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyView
            icon={status === 'tried' ? 'podium-outline' : 'bookmark-outline'}
            title={status === 'tried' ? 'Nothing ranked yet' : 'No wants yet'}
            hint={
              status === 'tried'
                ? 'Find a perfume you know and tap “I’ve tried it”. A few quick comparisons slot it into your list.'
                : 'Save perfumes you’re curious about from their page.'
            }
            action={<Button label="Find a perfume" variant="secondary" size="md" icon="search" onPress={() => router.navigate('/')} />}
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
                onLongPress={() => openActions(item)}
                trailing={
                  <IconButton icon="ellipsis-horizontal" size={32} onPress={() => openActions(item)} accessibilityLabel="More actions" />
                }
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
  },
  listContent: {
    paddingTop: 4,
    paddingBottom: 24,
  },
});
