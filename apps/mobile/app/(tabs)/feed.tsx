import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getFeed } from '@/lib/api';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Bottle } from '@/components/Bottle';
import { Avatar } from '@/components/Avatar';
import { Chip, ScorePill } from '@/components/Chip';
import { Icon, IconName } from '@/components/Icon';
import { EmptyView, ErrorView, FeedSkeleton, ListFooterLoading } from '@/components/StateViews';
import type { FeedEvent } from '@/types/api';

function verb(event: FeedEvent): { icon: IconName; text: string } {
  switch (event.type) {
    case 'ranked':
      return { icon: 'podium-outline', text: 'ranked' };
    case 'wanted':
      return { icon: 'bookmark-outline', text: 'wants to try' };
    case 'reviewed':
      return { icon: 'chatbubble-ellipses-outline', text: 'reviewed' };
  }
}

function timeAgo(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function FeedCard({ event }: { event: FeedEvent }) {
  const router = useRouter();
  const { icon, text } = verb(event);
  const name = event.user.display_name || event.user.username;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={() => event.perfume && router.push(`/perfume/${event.perfume.id}`)}
    >
      <View style={styles.cardHead}>
        <Pressable onPress={() => router.push(`/user/${event.user.username}`)} hitSlop={6} style={styles.who}>
          <Avatar username={event.user.username} uri={event.user.avatar_url} size={36} />
          <View style={styles.whoText}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <View style={styles.verbRow}>
              <Icon name={icon} size={13} color={colors.muted} />
              <Text style={styles.verb}>
                {text} · {timeAgo(event.created_at)}
              </Text>
            </View>
          </View>
        </Pressable>
        {event.type === 'ranked' && event.payload.score != null ? <ScorePill score={event.payload.score} /> : null}
      </View>

      {event.perfume ? (
        <View style={styles.perfume}>
          <Bottle houseName={event.perfume.house.name} size={36} />
          <View style={styles.perfumeText}>
            <Text style={styles.perfumeName} numberOfLines={1}>
              {event.perfume.name}
            </Text>
            <Text style={styles.perfumeHouse} numberOfLines={1}>
              {event.perfume.house.name}
            </Text>
          </View>
          {event.type === 'ranked' && event.payload.rank_position != null ? (
            <Chip label={`#${event.payload.rank_position}`} size="sm" />
          ) : null}
        </View>
      ) : null}

      {event.type === 'reviewed' && event.payload.review ? (
        <Text style={styles.review} numberOfLines={4}>
          “{event.payload.review}”
        </Text>
      ) : null}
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

  const events = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Feed" subtitle="What your people are ranking" />
      {isPending ? (
        <FeedSkeleton />
      ) : isError ? (
        <ErrorView message={error.message} onRetry={refetch} />
      ) : events.length === 0 ? (
        <EmptyView
          icon="people-outline"
          title="Nothing here yet"
          hint="Follow people to see their rankings here, or rank something yourself to get the ball rolling."
        />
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
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.l,
    padding: 14,
    gap: 12,
    ...shadow.card,
  },
  cardPressed: {
    borderColor: colors.amber,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  whoText: {
    flex: 1,
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 15,
    color: colors.ink,
  },
  verbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  verb: {
    fontSize: 12,
    color: colors.muted,
  },
  perfume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.paper,
    borderRadius: radius.m,
    padding: 10,
  },
  perfumeText: {
    flex: 1,
  },
  perfumeName: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.ink,
  },
  perfumeHouse: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  review: {
    fontFamily: fonts.serifLight,
    fontSize: 15,
    color: colors.ink2,
    lineHeight: 22,
    fontStyle: 'italic',
  },
});
