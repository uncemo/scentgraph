import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, errorMessage, getMyPerfumes, removeMyPerfume } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PerfumeRow, PERFUME_ROW_HEIGHT } from '@/components/PerfumeRow';
import { Button, IconButton } from '@/components/Button';
import { ActionSheet } from '@/components/Sheet';
import { ReviewSheet } from '@/components/ReviewSheet';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import type { PerfumeStatus, UserPerfume } from '@/types/api';

export default function MyPerfumes() {
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<PerfumeStatus>('tried');
  const [actionsFor, setActionsFor] = useState<UserPerfume | null>(null);
  const [removeFor, setRemoveFor] = useState<UserPerfume | null>(null);
  const [reviewFor, setReviewFor] = useState<UserPerfume | null>(null);

  const tried = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried') });
  const want = useQuery({ queryKey: ['myPerfumes', 'want'], queryFn: () => getMyPerfumes('want') });
  const active = status === 'tried' ? tried : want;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
    queryClient.invalidateQueries({ queryKey: ['me'] });
    queryClient.invalidateQueries({ queryKey: ['myStats'] });
    queryClient.invalidateQueries({ queryKey: ['feed'] });
    queryClient.invalidateQueries({ queryKey: ['user'] });
    queryClient.invalidateQueries({ queryKey: ['perfume'] });
  }

  const removeMutation = useMutation({ mutationFn: removeMyPerfume, onSuccess: invalidate });
  const moveToWant = useMutation({
    mutationFn: async (perfumeId: string) => {
      await removeMyPerfume(perfumeId);
      await addMyPerfume({ perfume_id: perfumeId, status: 'want' });
    },
    onSuccess: invalidate,
  });

  function remove(item: UserPerfume) {
    removeMutation.mutate(item.perfume.id, {
      onSuccess: () => {
        haptic.light();
        toast.show(`Removed ${item.perfume.name}`);
      },
      onError: (e) => toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => remove(item) } }),
    });
  }

  function toWant(item: UserPerfume) {
    moveToWant.mutate(item.perfume.id, {
      onSuccess: () => toast.show(`${item.perfume.name} moved to wants`),
      onError: (e) => toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => toWant(item) } }),
    });
  }

  function rank(item: UserPerfume) {
    haptic.tap();
    router.push({ pathname: '/rank', params: { perfumeId: item.perfume.id, perfumeName: item.perfume.name, replace: '1' } });
  }

  const renderItem = useCallback(
    ({ item }: { item: UserPerfume }) =>
      status === 'tried' ? (
        <PerfumeRow
          perfume={item.perfume}
          rank={item.rank_position ?? undefined}
          score={item.score}
          subtitle={item.perfume.house.name}
          detail={item.review ? `“${item.review}”` : null}
          onPress={() => router.push(`/perfume/${item.perfume.id}`)}
          onLongPress={() => {
            haptic.light();
            setActionsFor(item);
          }}
          trailing={<IconButton icon="ellipsis-horizontal" size={32} onPress={() => setActionsFor(item)} accessibilityLabel={`More actions for ${item.perfume.name}`} />}
        />
      ) : (
        <PerfumeRow
          perfume={item.perfume}
          onPress={() => router.push(`/perfume/${item.perfume.id}`)}
          onLongPress={() => {
            haptic.light();
            setActionsFor(item);
          }}
          trailing={
            <View style={styles.wantActions}>
              <Button label="Rank it" size="sm" onPress={() => rank(item)} accessibilityLabel={`Rank ${item.perfume.name}`} />
              <IconButton icon="ellipsis-horizontal" size={32} onPress={() => setActionsFor(item)} accessibilityLabel={`More actions for ${item.perfume.name}`} />
            </View>
          }
        />
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, router, styles]
  );

  const triedCount = tried.data?.length;
  const wantCount = want.data?.length;
  const subtitle =
    triedCount == null && wantCount == null
      ? ' '
      : [triedCount != null ? `${triedCount} ranked` : null, wantCount != null ? `${wantCount} to try` : null].filter(Boolean).join(' · ');

  return (
    <View style={styles.screen}>
      <ScreenHeader title="My Perfumes" subtitle={subtitle}>
        <SegmentedControl
          options={[
            { value: 'tried', label: 'Ranked', count: triedCount },
            { value: 'want', label: 'Want to try', count: wantCount },
          ]}
          value={status}
          onChange={setStatus}
        />
      </ScreenHeader>
      <View style={styles.list}>
        {active.isPending ? (
          <ListSkeleton withRank={status === 'tried'} />
        ) : active.isError ? (
          <ErrorView error={active.error} onRetry={active.refetch} />
        ) : active.data.length === 0 ? (
          <EmptyView
            icon={status === 'tried' ? 'podium-outline' : 'bookmark-outline'}
            title={status === 'tried' ? 'Nothing ranked yet' : 'No wants yet'}
            hint={
              status === 'tried'
                ? 'Find a perfume you know and tap “Rank it”. A few quick comparisons slot it into your list.'
                : 'Save perfumes you’re curious about from their page, then rank them once you’ve smelled them.'
            }
            action={<Button label="Explore perfumes" variant="secondary" size="md" icon="compass-outline" onPress={() => router.navigate('/')} />}
          />
        ) : (
          <FlatList
            data={active.data}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            extraData={status}
            getItemLayout={(_, index) => ({ length: PERFUME_ROW_HEIGHT, offset: PERFUME_ROW_HEIGHT * index, index })}
            initialNumToRender={12}
            windowSize={7}
            refreshing={active.isRefetching}
            onRefresh={() => {
              tried.refetch();
              want.refetch();
            }}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={
              status === 'tried' && active.data.length > 1 ? <Text style={styles.listHint}>Best first. Long-press a row for actions.</Text> : null
            }
          />
        )}
      </View>

      <ActionSheet
        visible={!!actionsFor}
        onClose={() => setActionsFor(null)}
        title={actionsFor?.perfume.name}
        subtitle={actionsFor?.perfume.house.name}
        actions={
          actionsFor?.status === 'tried'
            ? [
                { label: actionsFor.review ? 'Edit review' : 'Add review', icon: 'create-outline', onPress: () => setReviewFor(actionsFor) },
                { label: 'Re-rank', icon: 'repeat-outline', onPress: () => rank(actionsFor) },
                { label: 'Move to want list', icon: 'bookmark-outline', onPress: () => toWant(actionsFor) },
                { label: 'Remove from list', icon: 'trash-outline', destructive: true, onPress: () => setRemoveFor(actionsFor) },
              ]
            : actionsFor
              ? [
                  { label: 'Rank it', icon: 'podium-outline', onPress: () => rank(actionsFor) },
                  { label: 'Remove from wants', icon: 'trash-outline', destructive: true, onPress: () => setRemoveFor(actionsFor) },
                ]
              : []
        }
      />
      <ActionSheet
        visible={!!removeFor}
        onClose={() => setRemoveFor(null)}
        title={removeFor?.status === 'tried' ? 'Remove from your list?' : 'Remove from wants?'}
        subtitle={removeFor?.status === 'tried' ? `${removeFor.perfume.name}'s rank and review are deleted. Your comparisons stay.` : removeFor?.perfume.name}
        actions={[{ label: 'Remove', icon: 'trash-outline', destructive: true, onPress: () => removeFor && remove(removeFor) }]}
      />
      <ReviewSheet visible={!!reviewFor} onClose={() => setReviewFor(null)} perfume={reviewFor?.perfume ?? null} initial={reviewFor?.review} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingTop: 4,
    paddingBottom: 24,
  },
  listHint: {
    paddingHorizontal: t.spacing.gutter,
    paddingBottom: 6,
    fontSize: 12,
    color: t.colors.muted,
  },
  wantActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
}));
