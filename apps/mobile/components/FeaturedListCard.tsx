// Featured list card for the Feed carousel: image tile with the title over a dark wash,
// "You've tried 3 of 10" under it.
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { makeStyles } from '@/lib/theme';
import { Tappable } from '@/components/Tappable';
import { Bottle } from '@/components/Bottle';
import { haptic } from '@/lib/haptics';
import type { FeaturedListSummary } from '@/types/api';

export const FEATURED_CARD_WIDTH = 180;
export const FEATURED_CARD_GAP = 12;

interface FeaturedListCardProps {
  list: FeaturedListSummary;
  onPress: () => void;
  width?: number;
}

export function FeaturedListCard({ list, onPress, width = FEATURED_CARD_WIDTH }: FeaturedListCardProps) {
  const styles = useStyles();
  const progress = list.perfume_count > 0 ? `You've tried ${list.tried_count} of ${list.perfume_count}` : list.subtitle ?? '';
  return (
    <Tappable
      style={[styles.card, { width }]}
      onPress={() => {
        haptic.light();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${list.title}. ${progress}`}
    >
      <View style={[styles.tile, { width, height: width * 0.72 }]}>
        {list.cover_image_url ? (
          <Image source={{ uri: list.cover_image_url }} style={styles.image} contentFit="cover" transition={150} />
        ) : (
          <View style={styles.bottle} pointerEvents="none">
            <Bottle houseName={list.title} size={width * 0.3} />
          </View>
        )}
        <View style={styles.tint} />
        <View style={styles.wash} />
        <Text style={styles.title} numberOfLines={2}>
          {list.title}
        </Text>
      </View>
      <Text style={styles.progress} numberOfLines={1}>
        {progress}
      </Text>
    </Tappable>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    gap: 6,
  },
  tile: {
    borderRadius: t.radius.m,
    overflow: 'hidden',
    backgroundColor: t.colors.accentSoft,
    justifyContent: 'flex-end',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.colors.hairline,
  },
  tint: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(7,32,31,0.22)',
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottle: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 10,
  },
  wash: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '70%',
    backgroundColor: 'rgba(7,32,31,0.55)',
  },
  title: {
    ...t.type.h3,
    color: '#FFFFFF',
    padding: 12,
  },
  progress: {
    ...t.type.meta,
    color: t.colors.muted,
  },
}));
