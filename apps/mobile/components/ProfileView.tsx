// Shared profile layout: used by the Profile tab (me) and user/[username] (others).
import { ReactNode } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow } from '@/constants/theme';
import { PerfumeRow } from '@/components/PerfumeRow';
import { Avatar } from '@/components/Avatar';
import { EmptyView } from '@/components/StateViews';
import type { PublicProfile } from '@/types/api';

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

interface ProfileViewProps {
  profile: PublicProfile;
  /** True for the signed-in user's own profile (amber avatar ring). */
  self?: boolean;
  actions?: ReactNode;
  /** Rendered above the avatar, inside the safe area (e.g. a back button). */
  topLeft?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ProfileView({ profile, self = false, actions, topLeft, refreshing = false, onRefresh }: ProfileViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const top = profile.top ?? [];
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      refreshing={refreshing}
      onRefresh={onRefresh}
      data={top}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View>
          {topLeft ? <View style={styles.topLeft}>{topLeft}</View> : null}
          <View style={styles.head}>
            <Avatar username={profile.username} uri={profile.avatar_url} size={92} ring={self} />
            <Text style={styles.displayName}>{profile.display_name || profile.username}</Text>
            <Text style={styles.username}>@{profile.username}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          </View>

          <View style={styles.stats}>
            <Stat value={profile.counts.tried} label="ranked" />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.want} label="want" />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.followers} label="followers" />
            <View style={styles.statDivider} />
            <Stat value={profile.counts.following} label="following" />
          </View>

          {actions ? <View style={styles.actions}>{actions}</View> : null}

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Top perfumes</Text>
            {top.length > 0 ? <Text style={styles.sectionMeta}>best first</Text> : null}
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <PerfumeRow
          perfume={item.perfume}
          rank={item.rank_position ?? undefined}
          score={item.score}
          onPress={() => router.push(`/perfume/${item.perfume.id}`)}
        />
      )}
      ListEmptyComponent={
        <EmptyView
          icon="podium-outline"
          title="No rankings yet"
          hint={self ? 'Perfumes you mark as tried show up here, best first.' : 'Nothing ranked yet.'}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingBottom: 40,
  },
  topLeft: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  head: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  displayName: {
    marginTop: 16,
    fontFamily: fonts.serifBold,
    fontSize: 26,
    color: colors.ink,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  username: {
    marginTop: 2,
    fontSize: 15,
    color: colors.muted,
  },
  bio: {
    marginTop: 12,
    fontSize: 15,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    marginHorizontal: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: radius.l,
    paddingVertical: 14,
    ...shadow.card,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.hairline,
  },
  statValue: {
    fontFamily: fonts.serifBold,
    fontSize: 20,
    color: colors.ink,
  },
  statLabel: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  actions: {
    marginTop: 16,
    paddingHorizontal: 20,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 32,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: colors.ink,
  },
  sectionMeta: {
    fontSize: 12,
    color: colors.muted,
  },
});
