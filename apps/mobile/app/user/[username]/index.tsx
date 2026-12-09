// Another user's profile: Beli profile layout with a Follow button; stats, scent profile
// (public /users/{username}/stats), leaderboard position, ranked list.
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getLeaderboard, getMe, getUser, getUserPerfumes, getUserStats } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Header } from '@/components/Header';
import { ProfilePage } from '@/components/profile/ProfilePage';
import { FollowButton } from '@/components/FollowButton';
import { ErrorView, ProfileSkeleton } from '@/components/StateViews';

export default function UserProfile() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const styles = useStyles();
  const router = useRouter();

  const profile = useQuery({ queryKey: ['user', username], queryFn: () => getUser(username), enabled: !!username });
  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const isSelf = me.data?.username === username;
  const stats = useQuery({ queryKey: ['userStats', username], queryFn: () => getUserStats(username), enabled: !!username, retry: 0 });
  const ranked = useQuery({ queryKey: ['userPerfumes', username, 'tried'], queryFn: () => getUserPerfumes(username, 'tried'), enabled: !!username });
  const board = useQuery({ queryKey: ['leaderboard', 'everyone'], queryFn: () => getLeaderboard('everyone'), staleTime: 60_000 });
  const boardRank = isSelf ? board.data?.me?.rank : board.data?.items.find((r) => r.user.username === username)?.rank;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/feed'));
  const header = <Header title={profile.data?.display_name || (username ? `@${username}` : 'Profile')} onBack={back} />;

  if (profile.isPending) {
    return (
      <View style={styles.screen}>
        {header}
        <ProfileSkeleton />
      </View>
    );
  }
  if (profile.isError) {
    return (
      <View style={styles.screen}>
        {header}
        <ErrorView error={profile.error} onRetry={profile.refetch} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {header}
      <ProfilePage
        profile={profile.data}
        self={isSelf}
        ranked={ranked.data ?? profile.data.top}
        rankedLoading={ranked.isPending}
        rankedError={ranked.isError ? ranked.error : undefined}
        onRetryRanked={ranked.refetch}
        stats={stats.isError ? null : stats.data}
        statsLoading={stats.isPending}
        leaderboardRank={boardRank ?? null}
        refreshing={profile.isRefetching}
        onRefresh={() => {
          profile.refetch();
          stats.refetch();
          ranked.refetch();
          board.refetch();
        }}
        actions={isSelf ? null : <FollowButton userId={profile.data.id} username={profile.data.username} following={profile.data.is_following} style={styles.followBtn} />}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  followBtn: {
    minWidth: 160,
  },
}));
