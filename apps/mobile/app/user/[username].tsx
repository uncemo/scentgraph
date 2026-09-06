import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { followUser, getUser, unfollowUser } from '@/lib/api';
import { colors, fonts } from '@/constants/theme';
import { ProfileView } from '@/components/ProfileView';
import { ErrorView, LoadingView } from '@/components/StateViews';

export default function UserProfile() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username),
  });

  const followMutation = useMutation({
    mutationFn: (follow: boolean) => (follow ? followUser(data!.id) : unfollowUser(data!.id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user', username] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  if (isPending) return <LoadingView />;
  if (isError) return <ErrorView message={error.message} onRetry={refetch} />;

  const following = data.is_following;

  return (
    <View style={styles.screen}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backWrap}>
        <Text style={styles.back}>← Back</Text>
      </Pressable>
      <ProfileView
        profile={data}
        actions={
          <Pressable
            style={[styles.followBtn, following && styles.followingBtn]}
            disabled={followMutation.isPending}
            onPress={() => followMutation.mutate(!following)}
          >
            <Text style={[styles.followText, following && styles.followingText]}>
              {followMutation.isPending ? '…' : following ? 'Following ✓' : 'Follow'}
            </Text>
          </Pressable>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingTop: 70,
  },
  backWrap: {
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  back: {
    color: colors.amber,
    fontSize: 16,
  },
  followBtn: {
    alignSelf: 'center',
    backgroundColor: colors.amber,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 36,
  },
  followingBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.amber,
  },
  followText: {
    fontFamily: fonts.serif,
    color: colors.paper,
    fontSize: 15,
  },
  followingText: {
    color: colors.amber,
  },
});
