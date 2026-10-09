import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

interface BottleProps {
  houseName: string;
  size?: number;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

/** Stylized amber glass bottle with the house's initials etched on it. */
export function Bottle({ houseName, size = 56 }: BottleProps) {
  const capWidth = size * 0.34;
  const capHeight = size * 0.22;
  return (
    <View style={{ alignItems: 'center', width: size }}>
      <View
        style={[
          styles.cap,
          { width: capWidth, height: capHeight, borderTopLeftRadius: capWidth * 0.25, borderTopRightRadius: capWidth * 0.25 },
        ]}
      />
      <View
        style={[
          styles.body,
          {
            width: size,
            height: size * 1.15,
            borderRadius: size * 0.2,
          },
        ]}
      >
        <View style={[styles.shine, { height: size * 0.75, borderRadius: size * 0.1 }]} />
        <Text style={[styles.initials, { fontSize: size * 0.3 }]}>{initials(houseName)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cap: {
    backgroundColor: colors.amberDeep,
    marginBottom: -1,
  },
  body: {
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    left: '12%',
    top: '10%',
    width: '14%',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  initials: {
    fontFamily: fonts.serif,
    color: colors.paper,
    letterSpacing: 1,
  },
});
