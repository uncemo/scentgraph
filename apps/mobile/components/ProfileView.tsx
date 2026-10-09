// Shared profile layout: used by the Profile tab (me) and user/[username] (others).
import { ReactNode } from 'react';
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/constants/theme';
import { PerfumeRow } from '@/components/PerfumeRow';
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
  actions?: ReactNode;
  /** Rendered above the avatar, inside the safe area (e.g. a back link). */
  topLeft?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ProfileView({ profile, actions, topLeft, refreshing = false, onRefresh }: ProfileViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      refreshing={refreshing}
      onRefresh={onRefresh}
      data={profile.top_perfumes}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View>
          {topLeft ? <View style={styles.topLeft}>{topLeft}</View> : null}
          <View style={styles.head}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>{profile.username[0]?.toUpperCase()}</Text>
              </View>
            )}
            <Text style={styles.displayName}>{profile.display_name || profile.username}</Text>
            <Text style={styles.username}>@{profile.username}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          </View>

          <View style={styles.stats}>
            <Stat value={profile.counts.tried} label="tried" />
            <Stat value={profile.counts.want} label="want" />
            <Stat value={profile.counts.followers} label="followers" />
            <Stat value={profile.counts.following} label="following" />
          </View>

          {actions ? <View style={styles.actions}>{actions}</View> : null}

          <Text style={styles.sectionTitle}>Top perfumes</Text>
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
      ListEmptyComponent={<EmptyView title="No rankings yet" hint="Perfumes marked Tried show up here, best first." />}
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
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  head: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  avatarFallback: {
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: fonts.serifBold,
    fontSize: 34,
    color: colors.amberDeep,
  },
  displayName: {
    marginTop: 14,
    fontFamily: fonts.serifBold,
    fontSize: 24,
    color: colors.ink,
  },
  username: {
    marginTop: 2,
    fontSize: 14,
    color: colors.muted,
  },
  bio: {
    marginTop: 10,
    fontSize: 14,
    color: colors.ink,
    textAlign: 'center',
    lineHeight: 20,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
    marginTop: 22,
  },
  stat: {
    alignItems: 'center',
  },
  statValue: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
  },
  statLabel: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  actions: {
    marginTop: 20,
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: colors.ink,
    marginTop: 32,
    marginBottom: 6,
    paddingHorizontal: 20,
  },
});
