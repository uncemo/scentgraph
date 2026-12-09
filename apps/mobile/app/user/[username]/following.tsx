import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getFollowing } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button, IconButton } from '@/components/Button';
import { UserList } from '@/components/UserList';

export default function Following() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const styles = useStyles();
  const router = useRouter();
  const q = useQuery({ queryKey: ['following', username], queryFn: () => getFollowing(username) });
  return (
    <View style={styles.screen}>
      <ScreenHeader compact title="Following" subtitle={`@${username}`} left={<IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />} />
      <UserList
        users={q.data}
        isPending={q.isPending}
        isError={q.isError}
        error={q.error}
        refetch={q.refetch}
        isRefetching={q.isRefetching}
        emptyTitle="Not following anyone"
        emptyHint="Find people whose taste you trust."
        emptyAction={<Button label="Find people" variant="secondary" size="md" icon="search-outline" onPress={() => router.push('/users')} />}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.paper },
}));
