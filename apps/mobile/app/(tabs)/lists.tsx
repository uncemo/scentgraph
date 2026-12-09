// Lists tab (Beli "MY LISTS"): Tried · Want to try · Recs text tabs, filter pills, rows with score
// rings. ⊕ on a Want row starts ranking, bookmark on a Rec saves it, long-press → actions.
// Deep link: /lists?tab=tried|want|recs
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, getMyPerfumes, getRecs, removeMyPerfume, errorMessage } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { Header, HeaderButton } from '@/components/Header';
import { TextTabs } from '@/components/TextTabs';
import { ListRow, LIST_ROW_HEIGHT } from '@/components/ListRow';
import { ActionSheet } from '@/components/Sheet';
import { ReviewSheet } from '@/components/ReviewSheet';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListSkeleton } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import { ListFilterBar } from '@/components/lists/ListFilterBar';
import { applyPerfumeFilters, applyUserPerfumeFilters, defaultFilters, ListFilters, ListSort } from '@/components/lists/listFilters';
import { usePerfumeActions } from '@/components/lists/usePerfumeActions';
import type { Perfume, UserPerfume } from '@/types/api';

type Tab = 'tried' | 'want' | 'recs';
const tabs: Tab[] = ['tried', 'want', 'recs'];
const sortsFor: Record<Tab, ListSort[]> = { tried: ['score', 'recent', 'name'], want: ['recent', 'name'], recs: ['score', 'name'] };

export default function ListsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(tabs.includes(params.tab as Tab) ? (params.tab as Tab) : 'tried');
  const [filters, setFilters] = useState<Record<Tab, ListFilters>>({
    tried: defaultFilters,
    want: { ...defaultFilters, sort: 'recent' },
    recs: defaultFilters,
  });
  const [actionsFor, setActionsFor] = useState<UserPerfume | null>(null);
  const [removeFor, setRemoveFor] = useState<UserPerfume | null>(null);
  const [reviewFor, setReviewFor] = useState<UserPerfume | null>(null);
  const { rank, saveWant, saved, invalidateMine } = usePerfumeActions();

  // Follow deep links while mounted (tab bar keeps the screen alive).
  useEffect(() => {
    if (params.tab && tabs.includes(params.tab as Tab)) setTab(params.tab as Tab);
  }, [params.tab]);

  const tried = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried') });
  const want = useQuery({ queryKey: ['myPerfumes', 'want'], queryFn: () => getMyPerfumes('want') });
  const recs = useQuery({ queryKey: ['recs'], queryFn: () => getRecs(30), enabled: tab === 'recs' });

  const active = tab === 'tried' ? tried : tab === 'want' ? want : recs;
  const f = filters[tab];

  const triedRows = useMemo(() => (tried.data ? applyUserPerfumeFilters(tried.data, filters.tried) : []), [tried.data, filters.tried]);
  const wantRows = useMemo(() => (want.data ? applyUserPerfumeFilters(want.data, filters.want) : []), [want.data, filters.want]);
  const recRows = useMemo(() => (recs.data ? applyPerfumeFilters(recs.data.items.filter((p) => !saved.has(p.id)), filters.recs) : []), [recs.data, filters.recs, saved]);

  const moveToWant = useMutation({
    mutationFn: async (perfumeId: string) => {
      await removeMyPerfume(perfumeId);
      await addMyPerfume({ perfume_id: perfumeId, status: 'want' });
    },
    onSuccess: invalidateMine,
  });
  const removeMutation = useMutation({ mutationFn: removeMyPerfume, onSuccess: invalidateMine });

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
      onSuccess: () => toast.show(`${item.perfume.name} moved to Want to try`),
      onError: (e) => toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => toWant(item) } }),
    });
  }

  const openActions = useCallback((item: UserPerfume) => {
    haptic.light();
    setActionsFor(item);
  }, []);

  const renderMine = useCallback(
    ({ item }: { item: UserPerfume }) =>
      item.status === 'tried' ? (
        <ListRow
          perfume={item.perfume}
          rank={item.rank_position ?? undefined}
          score={item.score}
          detail={item.review ? `“${item.review}”` : undefined}
          onPress={() => router.push(`/perfume/${item.perfume.id}`)}
          onLongPress={() => openActions(item)}
        />
      ) : (
        <ListRow
          perfume={item.perfume}
          showRating
          onPress={() => router.push(`/perfume/${item.perfume.id}`)}
          onLongPress={() => openActions(item)}
          onAdd={() => rank(item.perfume)}
          onBookmark={() => setRemoveFor(item)}
          bookmarked
        />
      ),
    [router, openActions, rank]
  );

  const renderRec = useCallback(
    ({ item }: { item: Perfume }) => (
      <ListRow perfume={item} showRating onPress={() => router.push(`/perfume/${item.id}`)} onAdd={() => rank(item)} onBookmark={() => saveWant(item)} bookmarked={saved.has(item.id)} />
    ),
    [router, rank, saveWant, saved]
  );

  const count = tab === 'tried' ? tried.data?.length : tab === 'want' ? want.data?.length : recs.data?.items.length;
  const subtitle = count == null ? undefined : `${count} ${count === 1 ? 'perfume' : 'perfumes'}`;
  const visibleCount = tab === 'tried' ? triedRows.length : tab === 'want' ? wantRows.length : recRows.length;
  const filtered = count != null && visibleCount < count;

  function refresh() {
    tried.refetch();
    want.refetch();
    if (tab === 'recs') recs.refetch();
  }

  const listProps = {
    getItemLayout: (_: unknown, index: number) => ({ length: LIST_ROW_HEIGHT, offset: LIST_ROW_HEIGHT * index, index }),
    initialNumToRender: 12,
    windowSize: 7,
    refreshing: active.isRefetching,
    onRefresh: refresh,
    contentContainerStyle: styles.listContent,
    ListHeaderComponent: filtered ? (
      <Text style={styles.filterNote}>
        Showing {visibleCount} of {count}
      </Text>
    ) : null,
    ListEmptyComponent: filtered ? <EmptyState compact style={styles.emptyFix} icon="funnel-outline" title="Nothing matches these filters" actionLabel="Clear filters" onAction={() => setFilters((s) => ({ ...s, [tab]: { ...defaultFilters, sort: sortsFor[tab][0] } }))} /> : null,
  };

  return (
    <View style={styles.screen}>
      <Header title="My lists" subtitle={subtitle} border={false} right={<HeaderButton icon="add-circle-outline" accessibilityLabel="Rank a perfume" onPress={() => router.push('/search?intent=rank')} />}>
        <TextTabs<Tab>
          tabs={[
            { value: 'tried', label: 'Tried', count: tried.data?.length },
            { value: 'want', label: 'Want to try', count: want.data?.length },
            { value: 'recs', label: 'Recs' },
          ]}
          value={tab}
          onChange={(v) => {
            setTab(v);
            router.setParams({ tab: v });
          }}
        />
      </Header>
      <View style={styles.filters}>
        <ListFilterBar value={f} onChange={(next) => setFilters((s) => ({ ...s, [tab]: next }))} sorts={sortsFor[tab]} labels={tab === 'recs' ? { score: 'Recommended' } : undefined} />
      </View>

      {active.isPending ? (
        <ListSkeleton withRank={tab === 'tried'} withRing={tab === 'tried'} />
      ) : active.isError ? (
        <ErrorView error={active.error} onRetry={active.refetch} />
      ) : count === 0 ? (
        tab === 'tried' ? (
          <EmptyState icon="add-circle-outline" title="Nothing ranked yet" body="Find a perfume you know and tap ⊕. Say how it was, answer a few quick comparisons, and it slots into your list." actionLabel="Rank your first perfume" onAction={() => router.push('/search?intent=rank')} />
        ) : tab === 'want' ? (
          <EmptyState icon="bookmark-outline" title="Nothing to try yet" body="Save perfumes you're curious about from search, the feed or a featured list." actionLabel="Find perfumes" onAction={() => router.navigate('/search')} />
        ) : (
          <EmptyState icon="sparkles-outline" title="No recommendations yet" body="Rank a few perfumes and we'll suggest ones with the accords and notes you score highest." actionLabel="Rank a perfume" onAction={() => router.push('/search?intent=rank')} />
        )
      ) : tab === 'recs' ? (
        <FlatList data={recRows} keyExtractor={(p) => p.id} renderItem={renderRec} {...listProps} />
      ) : (
        <FlatList data={tab === 'tried' ? triedRows : wantRows} keyExtractor={(r) => r.id} renderItem={renderMine} extraData={tab} {...listProps} />
      )}

      <ActionSheet
        visible={!!actionsFor}
        onClose={() => setActionsFor(null)}
        title={actionsFor?.perfume.name}
        subtitle={actionsFor?.perfume.house.name}
        actions={
          actionsFor?.status === 'tried'
            ? [
                { label: 'Change how it was', icon: 'swap-horizontal-outline', onPress: () => rank(actionsFor.perfume) },
                { label: actionsFor.review ? 'Edit notes' : 'Add notes', icon: 'create-outline', onPress: () => setReviewFor(actionsFor) },
                { label: 'Move to Want to try', icon: 'bookmark-outline', onPress: () => toWant(actionsFor) },
                { label: 'Remove', icon: 'trash-outline', destructive: true, onPress: () => setRemoveFor(actionsFor) },
              ]
            : actionsFor
              ? [
                  { label: 'Rank it', icon: 'add-circle-outline', onPress: () => rank(actionsFor.perfume) },
                  { label: 'Remove', icon: 'trash-outline', destructive: true, onPress: () => setRemoveFor(actionsFor) },
                ]
              : []
        }
      />
      <ActionSheet
        visible={!!removeFor}
        onClose={() => setRemoveFor(null)}
        title={removeFor?.status === 'tried' ? 'Remove from Tried?' : 'Remove from Want to try?'}
        subtitle={removeFor?.status === 'tried' ? `${removeFor.perfume.name}'s rank and notes are deleted.` : removeFor?.perfume.name}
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
  filters: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  listContent: {
    paddingBottom: 24,
  },
  // EmptyState `compact` → flex: 0 → RN-web flex-basis 0: the box collapses to its padding without this.
  emptyFix: {
    flexBasis: 'auto',
  },
  filterNote: {
    ...t.type.caption,
    color: t.colors.muted,
    paddingHorizontal: t.spacing.gutter,
    paddingVertical: 8,
  },
}));
