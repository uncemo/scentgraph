// User row (Beli): avatar, bold name, @handle · meta, optional leading rank ("#4") and trailing slot.
// `highlight` tints the row (your own pinned leaderboard row).
import { ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { makeStyles, useTheme } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import type { Profile } from '@/types/api';

export const USER_ROW_HEIGHT = 64;

interface UserRowProps {
  user: Profile;
  /** Replaces the chevron (FollowButton, count). */
  trailing?: ReactNode;
  /** Default: push /user/[username]. */
  onPress?: () => void;
  /** Leading position ("#4"). */
  rank?: number;
  /** Second line; default "@username · bio". */
  meta?: string;
  /** Teal-tinted background + ring (my own row). */
  highlight?: boolean;
  /** Hairline under the row (default true). */
  divider?: boolean;
}

export function UserRow({ user, trailing, onPress, rank, meta, highlight, divider = true }: UserRowProps) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const name = user.display_name || user.username;
  const second = meta ?? `@${user.username}${user.bio ? ` · ${user.bio}` : ''}`;
  const role = Platform.OS === 'web' && trailing ? undefined : ('button' as const);
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/user/${user.username}`))}
      accessibilityRole={role}
      accessibilityLabel={`${rank != null ? `#${rank}, ` : ''}${name}, @${user.username}`}
      style={({ pressed }) => [styles.row, divider && styles.divider, highlight && styles.highlight, pressed && styles.pressed]}
    >
      {rank != null ? (
        <Text style={[styles.rank, rank <= 3 && styles.rankTop]} allowFontScaling={false}>
          #{rank}
        </Text>
      ) : null}
      <Avatar username={user.username} name={user.display_name} uri={user.avatar_url} size={40} ring={highlight} />
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.handle} numberOfLines={1}>
          {second}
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
    gap: 12,
    paddingHorizontal: t.spacing.gutter,
    backgroundColor: t.colors.paper,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  highlight: {
    backgroundColor: t.colors.accentTint,
  },
  pressed: {
    opacity: 0.7,
  },
  rank: {
    minWidth: 30,
    fontSize: 15,
    fontWeight: '700',
    color: t.colors.muted,
    fontVariant: ['tabular-nums'],
  },
  rankTop: {
    color: t.colors.accent,
  },
  info: {
    flex: 1,
  },
  name: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  handle: {
    marginTop: 1,
    ...t.type.meta,
    color: t.colors.muted,
  },
}));
