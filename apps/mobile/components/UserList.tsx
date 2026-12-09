// Followers / following / search results: a list of UserRows with follow buttons.
import { FlatList } from 'react-native';
import { UserRow, USER_ROW_HEIGHT } from '@/components/UserRow';
import { EmptyView, ErrorView, ListSkeleton } from '@/components/StateViews';
import type { IconName } from '@/components/Icon';
import type { Profile } from '@/types/api';

interface UserListProps {
  users: Profile[] | undefined;
  isPending: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => void;
  isRefetching?: boolean;
  emptyTitle: string;
  emptyHint?: string;
  emptyIcon?: IconName;
  emptyAction?: React.ReactNode;
  keyboardShouldPersistTaps?: boolean;
}

export function UserList({ users, isPending, isError, error, refetch, isRefetching, emptyTitle, emptyHint, emptyIcon = 'people-outline', emptyAction, keyboardShouldPersistTaps }: UserListProps) {
  if (isPending) return <ListSkeleton rows={6} />;
  if (isError) return <ErrorView error={error} onRetry={refetch} />;
  if (!users || users.length === 0) return <EmptyView icon={emptyIcon} title={emptyTitle} hint={emptyHint} action={emptyAction} />;
  return (
    <FlatList
      data={users}
      keyExtractor={(u) => u.id}
      renderItem={({ item }) => <UserRow user={item} />}
      getItemLayout={(_, index) => ({ length: USER_ROW_HEIGHT, offset: USER_ROW_HEIGHT * index, index })}
      refreshing={!!isRefetching}
      onRefresh={refetch}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps ? 'handled' : undefined}
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: 24 }}
    />
  );
}
