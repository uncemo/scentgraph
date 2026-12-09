// Shared profile layout: used by the Profile tab (me) and user/[username] (others).
import { ReactNode, useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMyPerfumes, getUserPerfumes } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { PerfumeRow, PERFUME_ROW_HEIGHT } from '@/components/PerfumeRow';
import { Avatar } from '@/components/Avatar';
import { Chip, formatCount } from '@/components/Chip';
import { AccordChip } from '@/components/NotePill';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/Button';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';
import type { MyStats, PerfumeStatus, PublicProfile, UserPerfume } from '@/types/api';

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [styles.stat, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.statValue}>{formatCount(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );
}

interface ProfileViewProps {
  profile: PublicProfile;
  /** True for the signed-in user's own profile (amber avatar ring, My Perfumes cache). */
  self?: boolean;
  actions?: ReactNode;
  /** Rendered above the avatar, inside the safe area (back / settings buttons). */
  topBar?: ReactNode;
  /** Scent profile from /me/stats (self only). */
  stats?: MyStats | null;
  statsLoading?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ProfileView({ profile, self = false, actions, topBar, stats, statsLoading, refreshing = false, onRefresh }: ProfileViewProps) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<PerfumeStatus>('tried');

  const list = useQuery({
    queryKey: self ? ['myPerfumes', status] : ['userPerfumes', profile.username, status],
    queryFn: () => (self ? getMyPerfumes(status) : getUserPerfumes(profile.username, status)),
    // The public profile already carries the ranked list; use it until the full one lands.
    placeholderData: status === 'tried' ? profile.top : undefined,
  });

  const renderItem = useCallback(
    ({ item }: { item: UserPerfume }) => (
      <PerfumeRow
        perfume={item.perfume}
        rank={status === 'tried' ? (item.rank_position ?? undefined) : undefined}
        score={status === 'tried' ? item.score : undefined}
        subtitle={item.perfume.house.name}
        detail={status === 'tried' ? (item.review ? `“${item.review}”` : null) : null}
        onPress={() => router.push(`/perfume/${item.perfume.id}`)}
      />
    ),
    [router, status]
  );

  const name = profile.display_name || profile.username;
  const showScent = self && (statsLoading || (stats && (stats.top_accords.length > 0 || stats.top_houses.length > 0 || stats.comparisons > 0)));

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      refreshing={refreshing}
      onRefresh={onRefresh}
      data={list.data ?? []}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      extraData={status}
      getItemLayout={(_, index) => ({ length: PERFUME_ROW_HEIGHT, offset: PERFUME_ROW_HEIGHT * index, index })}
      initialNumToRender={10}
      windowSize={7}
      ListHeaderComponent={
        <View>
          {topBar ? <View style={styles.topBar}>{topBar}</View> : null}
          <View style={styles.head}>
            <Avatar username={profile.username} uri={profile.avatar_url} size={92} ring={self} />
            <Text style={styles.displayName} accessibilityRole="header">
              {name}
            </Text>
            <Text style={styles.username}>@{profile.username}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          </View>

          <View style={styles.stats}>
            <Stat value={profile.counts.tried} label="ranked" />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.want} label="want" />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.followers} label="followers" onPress={() => router.push(`/user/${profile.username}/followers`)} />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.following} label="following" onPress={() => router.push(`/user/${profile.username}/following`)} />
          </View>

          {actions ? <View style={styles.actions}>{actions}</View> : null}

          {showScent ? (
            <View style={styles.scentCard}>
              <View style={styles.scentHead}>
                <Icon name="color-palette-outline" size={18} color={t.colors.amber} />
                <Text style={styles.scentTitle}>Your scent profile</Text>
              </View>
              {statsLoading || !stats ? (
                <Text style={styles.scentHint}>Working it out…</Text>
              ) : (
                <>
                  {stats.top_accords.length > 0 ? (
                    <View style={styles.scentGroup}>
                      <Text style={styles.scentLabel}>Accords you rank highest</Text>
                      <View style={styles.wrap}>
                        {stats.top_accords.slice(0, 6).map((a) => (
                          <AccordChip key={a.accord} accord={a.accord} size="sm" />
                        ))}
                      </View>
                    </View>
                  ) : null}
                  {stats.top_houses.length > 0 ? (
                    <View style={styles.scentGroup}>
                      <Text style={styles.scentLabel}>Houses</Text>
                      <View style={styles.wrap}>
                        {stats.top_houses.slice(0, 5).map((h) => (
                          <Chip key={h.house} label={`${h.house} · ${h.count}`} size="sm" />
                        ))}
                      </View>
                    </View>
                  ) : null}
                  {stats.top_notes.length > 0 ? (
                    <View style={styles.scentGroup}>
                      <Text style={styles.scentLabel}>Notes</Text>
                      <View style={styles.wrap}>
                        {stats.top_notes.slice(0, 6).map((n) => (
                          <Chip key={n.note} label={n.note} size="sm" />
                        ))}
                      </View>
                    </View>
                  ) : null}
                  <Text style={styles.scentHint}>
                    {stats.comparisons > 0 ? `${formatCount(stats.comparisons)} ${stats.comparisons === 1 ? 'comparison' : 'comparisons'} made so far.` : 'Rank a few perfumes to build your profile.'}
                  </Text>
                </>
              )}
            </View>
          ) : null}

          <View style={styles.listHead}>
            <SegmentedControl
              options={[
                { value: 'tried', label: 'Ranked', count: profile.counts.tried },
                { value: 'want', label: 'Want to try', count: profile.counts.want },
              ]}
              value={status}
              onChange={setStatus}
            />
          </View>
          {list.isPending && !list.data ? <ListSkeleton rows={4} withRank={status === 'tried'} /> : null}
          {list.isError ? <ErrorView compact error={list.error} onRetry={list.refetch} /> : null}
        </View>
      }
      ListEmptyComponent={
        list.isPending || list.isError ? null : (
          <EmptyView
            compact
            icon={status === 'tried' ? 'podium-outline' : 'bookmark-outline'}
            title={status === 'tried' ? 'No rankings yet' : 'No wants yet'}
            hint={
              self
                ? status === 'tried'
                  ? 'Perfumes you rank show up here, best first.'
                  : 'Perfumes you save to try later show up here.'
                : status === 'tried'
                  ? `${name} hasn't ranked anything yet.`
                  : `${name} has no wants yet.`
            }
            action={self ? <Button label="Explore perfumes" variant="secondary" size="md" icon="compass-outline" onPress={() => router.navigate('/')} /> : undefined}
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: t.spacing.gutter,
    marginBottom: 4,
  },
  head: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  displayName: {
    marginTop: 16,
    fontFamily: t.fonts.serifBold,
    fontSize: 26,
    color: t.colors.ink,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  username: {
    marginTop: 2,
    fontSize: 15,
    color: t.colors.muted,
  },
  bio: {
    marginTop: 12,
    fontSize: 15,
    color: t.colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    marginHorizontal: t.spacing.gutter,
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    paddingVertical: 12,
    ...t.shadow.card,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: t.colors.hairline,
  },
  statValue: {
    fontFamily: t.fonts.serifBold,
    fontSize: 20,
    color: t.colors.ink,
  },
  statLabel: {
    fontSize: 12,
    color: t.colors.muted,
    marginTop: 2,
  },
  actions: {
    marginTop: 16,
    paddingHorizontal: t.spacing.gutter,
  },
  scentCard: {
    marginTop: 20,
    marginHorizontal: t.spacing.gutter,
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    padding: 16,
    gap: 14,
    ...t.shadow.card,
  },
  scentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scentTitle: {
    ...t.type.h3,
    color: t.colors.ink,
  },
  scentGroup: {
    gap: 8,
  },
  scentLabel: {
    ...t.type.eyebrow,
    color: t.colors.muted,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  scentHint: {
    fontSize: 13,
    color: t.colors.muted,
  },
  listHead: {
    marginTop: 28,
    marginBottom: 8,
    paddingHorizontal: t.spacing.gutter,
  },
}));
