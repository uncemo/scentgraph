import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getMe, getUser } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { ProfileView } from '@/components/ProfileView';
import { IconButton } from '@/components/Button';
import { FollowButton } from '@/components/FollowButton';
import { ErrorView, ProfileSkeleton } from '@/components/StateViews';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function UserProfile() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username),
  });
  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const isSelf = me.data?.username === username;

  const back = <IconButton icon="chevron-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel="Back" />;

  if (isPending) {
    return (
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>{back}</View>
        <ProfileSkeleton />
      </View>
    );
  }
  if (isError) {
    return (
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>{back}</View>
        <ErrorView error={error} onRetry={refetch} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ProfileView
        profile={data}
        self={isSelf}
        refreshing={isRefetching}
        onRefresh={refetch}
        topBar={
          <>
            {back}
            <View />
          </>
        }
        actions={
          isSelf ? null : (
            <View style={styles.actions}>
              <FollowButton userId={data.id} username={data.username} following={data.is_following} style={styles.followBtn} />
            </View>
          )
        }
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  topBar: {
    paddingHorizontal: t.spacing.gutter,
    flexDirection: 'row',
  },
  actions: {
    alignItems: 'center',
  },
  followBtn: {
    minWidth: 180,
  },
}));
