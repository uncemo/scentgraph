import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getFeed } from '@/lib/api';
import { colors, fonts } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Bottle } from '@/components/Bottle';
import { EmptyView, ErrorView, FeedSkeleton, ListFooterLoading } from '@/components/StateViews';
import type { FeedEvent } from '@/types/api';

function eventLine(event: FeedEvent): string {
  const name = event.perfume?.name ?? 'a perfume';
  switch (event.type) {
    case 'ranked': {
      const pos = event.payload.rank_position != null ? ` #${event.payload.rank_position}` : '';
      const score = event.payload.score != null ? ` (${event.payload.score.toFixed(1)})` : '';
      return `ranked ${name}${pos}${score}`;
    }
    case 'wanted':
      return `wants to try ${name}`;
    case 'reviewed':
      return `reviewed ${name}`;
  }
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

function FeedCard({ event }: { event: FeedEvent }) {
  const router = useRouter();
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => event.perfume && router.push(`/perfume/${event.perfume.id}`)}
    >
      {event.perfume ? <Bottle houseName={event.perfume.house.name} size={40} /> : null}
      <View style={styles.cardBody}>
        <Text style={styles.line}>
          <Text style={styles.username} onPress={() => router.push(`/user/${event.user.username}`)}>
            {event.user.username}
          </Text>{' '}
          {eventLine(event)}
        </Text>
        {event.type === 'reviewed' && event.payload.review ? (
          <Text style={styles.review} numberOfLines={3}>
            “{event.payload.review}”
          </Text>
        ) : null}
        <Text style={styles.time}>{timeAgo(event.created_at)}</Text>
      </View>
    </Pressable>
  );
}

export default function Feed() {
  const { data, isPending, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isRefetching } =
    useInfiniteQuery({
      queryKey: ['feed'],
      queryFn: ({ pageParam }) => getFeed(pageParam),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    });

  const events = data?.pages.flatMap((p) => p.events) ?? [];

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Feed" subtitle="What your people are ranking" />
      {isPending ? (
        <FeedSkeleton />
      ) : isError ? (
        <ErrorView message={error.message} onRetry={refetch} />
      ) : events.length === 0 ? (
        <EmptyView title="Nothing here yet" hint="Follow people to see their rankings — or rank something yourself." />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FeedCard event={item} />}
          contentContainerStyle={styles.list}
          refreshing={isRefetching}
          onRefresh={refetch}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={<ListFooterLoading visible={isFetchingNextPage} />}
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
  list: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 16,
    padding: 16,
  },
  cardPressed: {
    borderColor: colors.amber,
  },
  cardBody: {
    flex: 1,
  },
  line: {
    fontSize: 15,
    color: colors.ink,
    lineHeight: 21,
  },
  username: {
    fontFamily: fonts.serif,
    color: colors.amber,
  },
  review: {
    marginTop: 6,
    fontSize: 14,
    color: colors.muted,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  time: {
    marginTop: 6,
    fontSize: 12,
    color: colors.muted,
  },
});
