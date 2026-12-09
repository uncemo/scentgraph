import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { followUser, getUser, unfollowUser } from '@/lib/api';
import { colors } from '@/constants/theme';
import { ProfileView } from '@/components/ProfileView';
import { Button, IconButton } from '@/components/Button';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useToast } from '@/components/Toast';

export default function UserProfile() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username),
  });

  const followMutation = useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(data!.id) : unfollowUser(data!.id)),
    onSuccess: (_, follow) => {
      queryClient.invalidateQueries({ queryKey: ['user', username] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.show(follow ? `Following @${username}` : `Unfollowed @${username}`);
    },
    onError: (e, follow) =>
      toast.error(`Could not ${follow ? 'follow' : 'unfollow'}: ${e.message}`, {
        action: { label: 'Retry', onPress: () => followMutation.mutate(follow) },
      }),
  });

  if (isPending) return <LoadingView />;
  if (isError) return <ErrorView message={error.message} onRetry={refetch} />;

  const following = data.is_following;

  return (
    <View style={styles.screen}>
      <ProfileView
        profile={data}
        refreshing={isRefetching}
        onRefresh={refetch}
        topLeft={<IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />}
        actions={
          <View style={styles.actions}>
            <Button
              label={following ? 'Following' : 'Follow'}
              icon={following ? 'checkmark' : 'person-add-outline'}
              variant={following ? 'secondary' : 'primary'}
              size="md"
              loading={followMutation.isPending}
              onPress={() => followMutation.mutate(!following)}
              style={styles.followBtn}
            />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  actions: {
    alignItems: 'center',
  },
  followBtn: {
    minWidth: 180,
  },
});
