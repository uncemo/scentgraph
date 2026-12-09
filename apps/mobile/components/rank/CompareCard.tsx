// One side of a pairwise comparison (Beli "Which do you prefer?"): image, house, name, top accords.
// Two of these sit side by side; the one being ranked carries a "New" tag.
import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Icon } from '@/components/Icon';
import type { Perfume } from '@/types/api';

interface CompareCardProps {
  perfume: Perfume;
  onPress: () => void;
  disabled?: boolean;
  isNew?: boolean;
  chosen?: boolean;
}

export function CompareCard({ perfume, onPress, disabled, isNew, chosen }: CompareCardProps) {
  const t = useTheme();
  const styles = useStyles();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: chosen ? 1.03 : 1, useNativeDriver: true, ...t.motion.spring }).start();
  }, [chosen, scale, t.motion.spring]);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Prefer ${perfume.name} by ${perfume.house.name}`}
      accessibilityState={{ selected: !!chosen, disabled: !!disabled }}
      onPressIn={() => Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 40, bounciness: 0 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: chosen ? 1.03 : 1, useNativeDriver: true, ...t.motion.spring }).start()}
      style={styles.flex}
    >
      <Animated.View style={[styles.card, chosen && styles.cardChosen, disabled && !chosen && styles.cardDimmed, { transform: [{ scale }] }]}>
        {isNew ? (
          <View style={styles.newTag}>
            <Text style={styles.newTagText}>New</Text>
          </View>
        ) : null}
        {chosen ? (
          <View style={styles.check}>
            <Icon name="checkmark" size={14} color={t.colors.onAccent} />
          </View>
        ) : null}
        <PerfumeImage perfume={perfume} size={96} height={120} tile style={styles.image} />
        <Text style={styles.house} numberOfLines={1}>
          {perfume.house.name}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {perfume.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[perfume.concentration, perfume.year ? String(perfume.year) : null].filter(Boolean).join(' · ') || ' '}
        </Text>
        {perfume.accords?.length ? (
          <Text style={styles.accords} numberOfLines={2}>
            {perfume.accords.slice(0, 3).join(' · ')}
          </Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: {
    flex: 1,
  },
  card: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 14,
    borderRadius: t.radius.l,
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    backgroundColor: t.colors.card,
    minHeight: 250,
  },
  cardChosen: {
    borderColor: t.colors.accent,
    backgroundColor: t.colors.accentTint,
  },
  cardDimmed: {
    opacity: 0.55,
  },
  image: {
    marginBottom: 8,
  },
  newTag: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: t.colors.accent,
    borderRadius: t.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    zIndex: 1,
  },
  newTagText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: t.colors.onAccent,
  },
  check: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  house: {
    ...t.type.caption,
    color: t.colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  name: {
    ...t.type.title,
    color: t.colors.ink,
    textAlign: 'center',
  },
  meta: {
    ...t.type.meta,
    color: t.colors.muted,
    textAlign: 'center',
  },
  accords: {
    ...t.type.caption,
    color: t.colors.ink2,
    textAlign: 'center',
    textTransform: 'capitalize',
    marginTop: 2,
  },
}));
