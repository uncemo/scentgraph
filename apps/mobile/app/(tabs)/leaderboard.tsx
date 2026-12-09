// Leaderboard tab (Beli): Friends · Everyone tabs, rows "#rank · avatar · name · N ranked",
// my own row pinned under the list.
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { getLeaderboard, getMe } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { Header } from '@/components/Header';
import { TextTabs } from '@/components/TextTabs';
import { UserRow, USER_ROW_HEIGHT } from '@/components/UserRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorView, UserListSkeleton } from '@/components/StateViews';
import type { LeaderboardRow, LeaderboardScope } from '@/types/api';

function rankedLabel(n: number) {
  return `${n} ranked`;
}

export default function LeaderboardScreen() {
  const styles = useStyles();
  const router = useRouter();
  const [scope, setScope] = useState<LeaderboardScope>('friends');
  const board = useQuery({ queryKey: ['leaderboard', scope], queryFn: () => getLeaderboard(scope) });
  const me = useQuery({ queryKey: ['me'], queryFn: getMe });

  const renderItem = useCallback(
    ({ item }: { item: LeaderboardRow }) => <UserRow user={item.user} rank={item.rank} meta={rankedLabel(item.tried_count)} highlight={item.user.id === me.data?.id} trailing={<View />} />,
    [me.data?.id]
  );

  const items = board.data?.items ?? [];
  const onlyMe = scope === 'friends' && items.length <= 1;

  return (
    <View style={styles.screen}>
      <Header title="Leaderboard" border={false}>
        <TextTabs<LeaderboardScope>
          tabs={[
            { value: 'friends', label: 'Friends' },
            { value: 'everyone', label: 'Everyone' },
          ]}
          value={scope}
          onChange={setScope}
        />
      </Header>

      {board.isPending ? (
        <UserListSkeleton />
      ) : board.isError ? (
        <ErrorView error={board.error} onRetry={board.refetch} />
      ) : onlyMe ? (
        <EmptyState icon="people-outline" title="Just you so far" body="Follow people to see how your tried count stacks up against theirs." actionLabel="Find people" onAction={() => router.push('/users')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(row) => row.user.id}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ length: USER_ROW_HEIGHT, offset: USER_ROW_HEIGHT * index, index })}
          initialNumToRender={15}
          windowSize={7}
          refreshing={board.isRefetching}
          onRefresh={board.refetch}
          contentContainerStyle={styles.list}
        />
      )}

      {board.data?.me && me.data ? (
        <View style={styles.pinned}>
          <UserRow user={me.data} rank={board.data.me.rank} meta={`You · ${rankedLabel(board.data.me.tried_count)}`} highlight divider={false} trailing={<View />} onPress={() => router.navigate('/profile')} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  list: {
    paddingBottom: 8,
  },
  pinned: {
    borderTopWidth: 1,
    borderTopColor: t.colors.hairlineStrong,
  },
}));
