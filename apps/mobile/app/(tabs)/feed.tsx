// Feed tab (Beli home): search lookalike, teal pill row, Featured lists carousel, then "Your feed"
// cards with Like (optimistic), Rank (⊕ → rank flow) and Save (want). Pull-to-refresh, cursor paging.
import { useCallback } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { errorMessage, getFeaturedLists, getFeed, likeFeedItem, searchUsers, unlikeFeedItem } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Header, HeaderButton } from '@/components/Header';
import { FeedCard } from '@/components/FeedCard';
import { UserRow } from '@/components/UserRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, FeedSkeleton, ListFooterLoading } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import { FeedTop } from '@/components/feed/FeedTop';
import { usePerfumeActions } from '@/components/lists/usePerfumeActions';
import type { FeedEvent, FeedPage } from '@/types/api';

const FEED_KEY = ['feed'];

export default function Feed() {
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { rank, saveWant, saved } = usePerfumeActions();

  const feed = useInfiniteQuery({
    queryKey: FEED_KEY,
    queryFn: ({ pageParam }) => getFeed(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
  });
  const lists = useQuery({ queryKey: ['featuredLists'], queryFn: getFeaturedLists });
  const events = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const empty = !feed.isPending && !feed.isError && events.length === 0;
  // Suggestions for an empty feed (the API returns a few profiles for an empty query).
  const people = useQuery({ queryKey: ['users', ''], queryFn: () => searchUsers({ q: '', limit: 5 }), enabled: empty, retry: 0 });

  function patchItem(id: string, patch: (item: FeedEvent) => FeedEvent) {
    queryClient.setQueryData<InfiniteData<FeedPage>>(FEED_KEY, (old) =>
      old ? { ...old, pages: old.pages.map((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? patch(i) : i)) })) } : old
    );
  }

  const toggleLike = useCallback(
    async (item: FeedEvent) => {
      const liked = !item.liked_by_me;
      patchItem(item.id, (i) => ({ ...i, liked_by_me: liked, likes: Math.max(0, i.likes + (liked ? 1 : -1)) }));
      try {
        await (liked ? likeFeedItem(item.id) : unlikeFeedItem(item.id));
      } catch (e) {
        patchItem(item.id, (i) => ({ ...i, liked_by_me: !liked, likes: Math.max(0, i.likes + (liked ? -1 : 1)) }));
        toast.error(errorMessage(e));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryClient, toast]
  );

  const renderItem = useCallback(
    ({ item }: { item: FeedEvent }) => (
      <FeedCard
        item={item}
        onLike={toggleLike}
        onAdd={(i) => i.perfume && rank(i.perfume)}
        onBookmark={(i) => i.perfume && saveWant(i.perfume)}
        bookmarked={!!item.perfume && saved.has(item.perfume.id)}
      />
    ),
    [toggleLike, rank, saveWant, saved]
  );

  function refresh() {
    feed.refetch();
    lists.refetch();
  }

  return (
    <View style={styles.screen}>
      <Header title="ScentGraph" right={<HeaderButton icon="person-add-outline" accessibilityLabel="Find people" onPress={() => router.push('/users')} />} border={false} />
      <FlatList
        data={feed.isPending || feed.isError ? [] : events}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshing={feed.isRefetching && !feed.isFetchingNextPage}
        onRefresh={refresh}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        initialNumToRender={6}
        windowSize={7}
        ListHeaderComponent={<FeedTop lists={lists.data?.items} listsLoading={lists.isPending} showFeedTitle={!empty} />}
        ListEmptyComponent={
          feed.isPending ? (
            <FeedSkeleton cards={2} />
          ) : feed.isError ? (
            <ErrorView compact error={feed.error} onRetry={feed.refetch} />
          ) : (
            <View>
              <EmptyState compact style={styles.emptyFix} icon="people-outline" title="Your feed is quiet" body="Follow a few people to see what they rank and write. Or rank something yourself to get the ball rolling." actionLabel="Find people" onAction={() => router.push('/users')} />
              {people.data && people.data.length > 0 ? (
                <View>
                  <Text style={styles.suggestTitle}>People to follow</Text>
                  {people.data.map((u) => (
                    <UserRow key={u.id} user={u} />
                  ))}
                </View>
              ) : null}
            </View>
          )
        }
        ListFooterComponent={<ListFooterLoading visible={feed.isFetchingNextPage} />}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  list: {
    paddingBottom: 24,
  },
  // EmptyState `compact` sets flex: 0, which RN-web turns into flex-basis 0 → the box collapses to its padding.
  emptyFix: {
    flexBasis: 'auto',
  },
  suggestTitle: {
    ...t.type.h3,
    color: t.colors.ink,
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 8,
    paddingBottom: 6,
  },
}));
