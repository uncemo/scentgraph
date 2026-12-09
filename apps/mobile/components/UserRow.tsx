import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import type { Profile } from '@/types/api';

export const USER_ROW_HEIGHT = 68;

export function UserRow({ user, trailing, onPress }: { user: Profile; trailing?: ReactNode; onPress?: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const name = user.display_name || user.username;
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/user/${user.username}`))}
      accessibilityRole="button"
      accessibilityLabel={`${name}, @${user.username}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Avatar username={user.username} uri={user.avatar_url} size={44} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.handle} numberOfLines={1}>
          @{user.username}
          {user.bio ? ` · ${user.bio}` : ''}
        </Text>
      </View>
      {trailing ?? <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} />}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    height: USER_ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: t.spacing.gutter,
  },
  pressed: {
    backgroundColor: t.colors.amberTint,
  },
  info: {
    flex: 1,
  },
  name: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    color: t.colors.ink,
  },
  handle: {
    marginTop: 2,
    fontSize: 13,
    color: t.colors.muted,
  },
}));
