import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { getFeed, searchUsers } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { timeAgo } from '@/lib/format';
import { ScreenHeader } from '@/components/ScreenHeader';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Avatar } from '@/components/Avatar';
import { Chip, ScorePill } from '@/components/Chip';
import { Icon, IconName } from '@/components/Icon';
import { Button, IconButton } from '@/components/Button';
import { UserRow } from '@/components/UserRow';
import { Tappable } from '@/components/Tappable';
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

function FeedCard({ event }: { event: FeedEvent }) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { icon, text } = verb(event);
  const name = event.user.display_name || event.user.username;
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Pressable
          onPress={() => router.push(`/user/${event.user.username}`)}
          hitSlop={6}
          style={styles.who}
          accessibilityRole="button"
          accessibilityLabel={`${name}'s profile`}
        >
          <Avatar username={event.user.username} uri={event.user.avatar_url} size={38} />
          <View style={styles.whoText}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <View style={styles.verbRow}>
              <Icon name={icon} size={13} color={t.colors.muted} />
              <Text style={styles.verb}>
                {text} · {timeAgo(event.created_at)}
              </Text>
            </View>
          </View>
        </Pressable>
        {event.type === 'ranked' && event.payload.score != null ? <ScorePill score={event.payload.score} /> : null}
      </View>

      {event.perfume ? (
        <Tappable
          style={styles.perfume}
          onPress={() => router.push(`/perfume/${event.perfume!.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${event.perfume.name} by ${event.perfume.house.name}`}
        >
          <PerfumeImage perfume={event.perfume} size={48} height={60} tile />
          <View style={styles.perfumeText}>
            <Text style={styles.perfumeHouse} numberOfLines={1}>
              {event.perfume.house.name}
            </Text>
            <Text style={styles.perfumeName} numberOfLines={2}>
              {event.perfume.name}
            </Text>
          </View>
          {event.type === 'ranked' && event.payload.rank_position != null ? <Chip label={`#${event.payload.rank_position}`} size="sm" /> : <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} />}
        </Tappable>
      ) : null}

      {event.payload.review ? (
        <Text style={styles.review} numberOfLines={5}>
          “{event.payload.review}”
        </Text>
      ) : null}
    </View>
  );
}

function Suggestions({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const people = useQuery({ queryKey: ['users', ''], queryFn: () => searchUsers({ q: '', limit: 5 }), retry: 0 });
  return (
    <ScrollView style={styles.suggest} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.amber} />}>
      <EmptyView
        compact
        icon="people-outline"
        title="Your feed is quiet"
        hint="Follow a few people to see what they rank and review. Or rank something yourself to get the ball rolling."
        action={
          <>
            <Button label="Find people" variant="secondary" size="md" icon="search-outline" onPress={() => router.push('/users')} />
            <Button label="Explore" variant="ghost" size="md" icon="compass-outline" onPress={() => router.navigate('/')} />
          </>
        }
      />
      {people.data && people.data.length > 0 ? (
        <View>
          <Text style={styles.suggestTitle}>People to follow</Text>
          {people.data.map((u) => (
            <UserRow key={u.id} user={u} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

export default function Feed() {
  const styles = useStyles();
  const router = useRouter();
  const { data, isPending, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isRefetching } = useInfiniteQuery({
    queryKey: ['feed'],
    queryFn: ({ pageParam }) => getFeed(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
  });

  const events = data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Feed" subtitle="What your people are ranking" right={<IconButton icon="person-add-outline" tone="card" onPress={() => router.push('/users')} accessibilityLabel="Find people" />} />
      {isPending ? (
        <FeedSkeleton />
      ) : isError ? (
        <ErrorView error={error} onRetry={refetch} />
      ) : events.length === 0 ? (
        <Suggestions refreshing={isRefetching} onRefresh={refetch} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <FeedCard event={item} />}
          contentContainerStyle={styles.list}
          refreshing={isRefetching && !isFetchingNextPage}
          onRefresh={refetch}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          initialNumToRender={8}
          windowSize={7}
          removeClippedSubviews
          ListFooterComponent={<ListFooterLoading visible={isFetchingNextPage} />}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    padding: 14,
    gap: 12,
    ...t.shadow.card,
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
    minHeight: 44,
  },
  whoText: {
    flex: 1,
  },
  name: {
    fontFamily: t.fonts.serif,
    fontSize: 15,
    color: t.colors.ink,
  },
  verbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  verb: {
    fontSize: 12,
    color: t.colors.muted,
  },
  perfume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: t.colors.paper,
    borderRadius: t.radius.m,
    padding: 10,
  },
  perfumeText: {
    flex: 1,
  },
  perfumeHouse: {
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: t.colors.muted,
  },
  perfumeName: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    lineHeight: 20,
    color: t.colors.ink,
    marginTop: 2,
  },
  review: {
    ...t.type.serifBody,
    fontSize: 15,
    lineHeight: 22,
    color: t.colors.ink2,
    fontStyle: 'italic',
  },
  suggest: {
    flex: 1,
  },
  suggestTitle: {
    ...t.type.eyebrow,
    color: t.colors.muted,
    paddingHorizontal: t.spacing.gutter,
    marginBottom: 6,
  },
}));
