import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, houseColor, lighten } from '@/constants/theme';

interface AvatarProps {
  username: string;
  uri?: string | null;
  size?: number;
  /** Amber ring, for the signed-in user's own profile. */
  ring?: boolean;
}

/** Circular avatar: the user's image if they have one, otherwise an initial on a tint derived from the username. */
export function Avatar({ username, uri, size = 44, ring = false }: AvatarProps) {
  const tint = houseColor(username);
  const inner = uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  ) : (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: lighten(tint, 0.72) },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.42, color: tint }]}>{username[0]?.toUpperCase() ?? '?'}</Text>
    </View>
  );
  if (!ring) return inner;
  return (
    <View style={[styles.ring, { padding: 3, borderRadius: size / 2 + 5 }]}>{inner}</View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.serifBold,
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.amber,
  },
});
