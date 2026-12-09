import { useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { houseColor, lighten, alpha } from '@/constants/theme';
import { makeStyles, useTheme } from '@/lib/theme';

interface AvatarProps {
  username: string;
  /** Display name; its first letter is the fallback initial (username otherwise). */
  name?: string | null;
  uri?: string | null;
  size?: number;
  /** Teal ring, for the signed-in user's own profile / pinned leaderboard row. */
  ring?: boolean;
}

/** Circular avatar: the user's image if they have one, otherwise an initial on a tint derived from the username. */
export function Avatar({ username, name, uri, size = 44, ring = false }: AvatarProps) {
  const t = useTheme();
  const styles = useStyles();
  const [failed, setFailed] = useState(false);
  const tint = houseColor(username);
  const showImage = !!uri && !failed;
  const inner = showImage ? (
    <Image
      source={{ uri: uri! }}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.paperDeep }}
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
      accessibilityLabel={`${name || username}'s avatar`}
    />
  ) : (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: t.isDark ? alpha(tint, 0.3) : lighten(tint, 0.78) },
      ]}
      accessibilityLabel={`${name || username}'s avatar`}
    >
      <Text style={[styles.initial, { fontSize: size * 0.42, color: t.isDark ? lighten(tint, 0.4) : tint }]}>{(name?.trim() || username)[0]?.toUpperCase() ?? '?'}</Text>
    </View>
  );
  if (!ring) return inner;
  return <View style={[styles.ring, { padding: 2, borderRadius: size / 2 + 4 }]}>{inner}</View>;
}

const useStyles = makeStyles((t) => ({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontWeight: '700',
  },
  ring: {
    borderWidth: 2,
    borderColor: t.colors.accent,
  },
}));
