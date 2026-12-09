// People search: /users?q= prefix match on username / display name, rows as UserRow.
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { searchUsers } from '@/lib/api';
import { makeStyles } from '@/lib/theme';
import { useDebounced } from '@/lib/hooks';
import { Header } from '@/components/Header';
import { SearchField } from '@/components/SearchField';
import { UserList } from '@/components/UserList';

export default function UserSearch() {
  const styles = useStyles();
  const [q, setQ] = useState('');
  const debounced = useDebounced(q.trim(), 250);
  const query = useQuery({
    queryKey: ['users', debounced],
    queryFn: () => searchUsers({ q: debounced, limit: 30 }),
    placeholderData: keepPreviousData,
  });
  return (
    <View style={styles.screen}>
      <Header title="People" onBack>
        <View style={styles.search}>
          <SearchField value={q} onChangeText={setQ} placeholder="Search a member" autoFocus />
        </View>
      </Header>
      <UserList
        users={query.data}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        refetch={query.refetch}
        isRefetching={query.isRefetching && !query.isPlaceholderData}
        emptyIcon="person-outline"
        emptyTitle={debounced ? `No one called “${debounced}”` : 'Search for people'}
        emptyHint={debounced ? 'Try the start of their username.' : 'Type a username or display name.'}
        keyboardShouldPersistTaps
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.paper },
  search: { paddingHorizontal: t.spacing.gutter, paddingBottom: 10 },
}));
