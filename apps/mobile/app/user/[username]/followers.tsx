import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getFollowers } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { IconButton } from '@/components/Button';
import { UserList } from '@/components/UserList';

export default function Followers() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const styles = useStyles();
  const router = useRouter();
  const q = useQuery({ queryKey: ['followers', username], queryFn: () => getFollowers(username) });
  return (
    <View style={styles.screen}>
      <ScreenHeader compact title="Followers" subtitle={`@${username}`} left={<IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />} />
      <UserList users={q.data} isPending={q.isPending} isError={q.isError} error={q.error} refetch={q.refetch} isRefetching={q.isRefetching} emptyTitle="No followers yet" emptyHint="Rankings and reviews are what bring people in." />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.paper },
}));
