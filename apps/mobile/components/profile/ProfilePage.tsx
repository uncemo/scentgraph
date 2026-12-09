// Profile layout (Beli) shared by the Profile tab and /user/[username]: avatar, name, @username,
// bio, StatsRow (Tried · Want · Followers · Following), Scent profile chips, leaderboard rank line,
// then the ranked list as ListRows. The caller supplies the header slots and queries.
import { ReactNode, useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { AccordChip } from '@/components/NotePill';
import { Icon } from '@/components/Icon';
import { StatsRow } from '@/components/StatsRow';
import { ListRow, LIST_ROW_HEIGHT } from '@/components/ListRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, ListSkeleton, SkeletonBlock } from '@/components/StateViews';
import { formatCount } from '@/lib/format';
import type { PublicProfile, UserPerfume, UserStats } from '@/types/api';

interface ProfilePageProps {
  profile: PublicProfile;
  self: boolean;
  /** Ranked rows, best first (undefined while loading). */
  ranked: UserPerfume[] | undefined;
  rankedLoading?: boolean;
  rankedError?: unknown;
  onRetryRanked?: () => void;
  stats?: UserStats | null;
  statsLoading?: boolean;
  /** Position on the Everyone leaderboard; null/undefined hides the line. */
  leaderboardRank?: number | null;
  /** Follow button / edit profile, rendered under the bio. */
  actions?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  onLongPressRow?: (row: UserPerfume) => void;
}

export function ProfilePage({ profile, self, ranked, rankedLoading, rankedError, onRetryRanked, stats, statsLoading, leaderboardRank, actions, refreshing = false, onRefresh, onLongPressRow }: ProfilePageProps) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const name = profile.display_name || profile.username;
  const hasScent = !!stats && (stats.top_accords.length > 0 || stats.top_notes.length > 0 || stats.top_houses.length > 0);

  const renderItem = useCallback(
    ({ item }: { item: UserPerfume }) => (
      <ListRow
        perfume={item.perfume}
        rank={item.rank_position ?? undefined}
        score={item.score}
        detail={item.review ? `“${item.review}”` : undefined}
        onPress={() => router.push(`/perfume/${item.perfume.id}`)}
        onLongPress={onLongPressRow ? () => onLongPressRow(item) : undefined}
      />
    ),
    [router, onLongPressRow]
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshing={refreshing}
      onRefresh={onRefresh}
      data={ranked ?? []}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      getItemLayout={(_, index) => ({ length: LIST_ROW_HEIGHT, offset: LIST_ROW_HEIGHT * index, index })}
      initialNumToRender={10}
      windowSize={7}
      ListHeaderComponent={
        <View>
          <View style={styles.head}>
            <Avatar username={profile.username} uri={profile.avatar_url} size={88} ring={self} />
            <Text style={styles.name} accessibilityRole="header">
              {name}
            </Text>
            <Text style={styles.username}>@{profile.username}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            {actions ? <View style={styles.actions}>{actions}</View> : null}
          </View>

          <StatsRow
            items={[
              { label: 'Tried', value: profile.counts.tried, onPress: self ? () => router.navigate('/lists?tab=tried') : undefined },
              { label: 'Want', value: profile.counts.want, onPress: self ? () => router.navigate('/lists?tab=want') : undefined },
              { label: 'Followers', value: profile.counts.followers, onPress: () => router.push(`/user/${profile.username}/followers`) },
              { label: 'Following', value: profile.counts.following, onPress: () => router.push(`/user/${profile.username}/following`) },
            ]}
          />

          {leaderboardRank != null ? (
            <Pressable onPress={() => router.navigate('/leaderboard')} accessibilityRole="button" accessibilityLabel={`Number ${leaderboardRank} on the leaderboard`} style={({ pressed }) => [styles.rankLine, pressed && { opacity: 0.6 }]}>
              <Icon name="trophy-outline" size={18} color={t.colors.accent} />
              <Text style={styles.rankText}>
                <Text style={styles.rankStrong}>#{leaderboardRank}</Text> on the leaderboard
              </Text>
              <Icon name="chevron-forward" size={16} color={t.colors.hairlineStrong} />
            </Pressable>
          ) : null}

          {statsLoading || hasScent ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Scent profile</Text>
              {statsLoading || !stats ? (
                <View style={styles.wrap}>
                  <SkeletonBlock width={80} height={30} radius={15} />
                  <SkeletonBlock width={96} height={30} radius={15} />
                  <SkeletonBlock width={72} height={30} radius={15} />
                </View>
              ) : (
                <>
                  {stats.top_accords.length > 0 ? (
                    <View style={styles.wrap}>
                      {stats.top_accords.slice(0, 6).map((a) => (
                        <AccordChip key={a.accord} accord={a.accord} />
                      ))}
                    </View>
                  ) : null}
                  {stats.top_notes.length > 0 ? (
                    <View style={styles.wrap}>
                      {stats.top_notes.slice(0, 6).map((n) => (
                        <Chip key={n.note} label={n.note} icon="leaf-outline" outlined />
                      ))}
                    </View>
                  ) : null}
                  {stats.top_houses.length > 0 ? (
                    <View style={styles.wrap}>
                      {stats.top_houses.slice(0, 5).map((h) => (
                        <Chip key={h.house} label={`${h.house} · ${h.count}`} />
                      ))}
                    </View>
                  ) : null}
                  {stats.comparisons > 0 ? <Text style={styles.sectionMeta}>{formatCount(stats.comparisons)} comparisons made</Text> : null}
                </>
              )}
            </View>
          ) : null}

          <View style={styles.listHead}>
            <Text style={styles.sectionTitle}>Ranked</Text>
            <Text style={styles.sectionMeta}>{profile.counts.tried > 0 ? `${profile.counts.tried} · best first` : ''}</Text>
          </View>
          {rankedLoading && !ranked ? <ListSkeleton rows={4} withRank /> : null}
          {rankedError !== undefined && rankedError !== null ? <ErrorView compact error={rankedError} onRetry={onRetryRanked} /> : null}
        </View>
      }
      ListEmptyComponent={
        rankedLoading || rankedError ? null : (
          <EmptyState
            compact
            style={styles.emptyFix}
            icon="add-circle-outline"
            title={self ? 'Nothing ranked yet' : `${name} hasn't ranked anything yet`}
            body={self ? 'Perfumes you rank show up here, best first.' : undefined}
            actionLabel={self ? 'Rank your first perfume' : undefined}
            onAction={self ? () => router.push('/search?intent=rank') : undefined}
          />
        )
      }
    />
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  content: {
    paddingBottom: 40,
  },
  head: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 18,
  },
  name: {
    marginTop: 12,
    ...t.type.h2,
    color: t.colors.ink,
    textAlign: 'center',
  },
  username: {
    marginTop: 2,
    ...t.type.body,
    color: t.colors.muted,
  },
  bio: {
    marginTop: 10,
    ...t.type.body,
    color: t.colors.ink2,
    textAlign: 'center',
    maxWidth: 340,
  },
  actions: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  rankLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: t.spacing.gutter,
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  rankText: {
    flex: 1,
    ...t.type.body,
    color: t.colors.ink2,
  },
  rankStrong: {
    fontWeight: '700',
    color: t.colors.ink,
  },
  section: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 16,
    paddingBottom: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  sectionTitle: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  sectionMeta: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  // EmptyState `compact` → flex: 0 → RN-web flex-basis 0: the box collapses to its padding without this.
  emptyFix: {
    flexBasis: 'auto',
  },
  listHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 18,
    paddingBottom: 8,
  },
}));
