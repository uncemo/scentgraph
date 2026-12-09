import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getFollowers } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Header } from '@/components/Header';
import { UserList } from '@/components/UserList';

export default function Followers() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const styles = useStyles();
  const q = useQuery({ queryKey: ['followers', username], queryFn: () => getFollowers(username) });
  return (
    <View style={styles.screen}>
      <Header title="Followers" subtitle={`@${username}`} onBack />
      <UserList users={q.data} isPending={q.isPending} isError={q.isError} error={q.error} refetch={q.refetch} isRefetching={q.isRefetching} emptyTitle="No followers yet" emptyHint="Rankings and notes are what bring people in." />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.paper },
}));
