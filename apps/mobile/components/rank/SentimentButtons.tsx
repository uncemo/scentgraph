// Step 1 of the rank flow (Beli "How was it?"): three big reaction buttons, one per sentiment bucket.
// Colour hints at the score range the bucket maps to (liked = green, fine = amber, disliked = red).
import { Pressable, Text, View } from 'react-native';
import { makeStyles, useTheme } from '@/lib/theme';
import { sentimentLabel } from '@/constants/theme';
import { Icon, IconName } from '@/components/Icon';
import { haptic } from '@/lib/haptics';
import type { Sentiment } from '@/types/api';

const options: { value: Sentiment; icon: IconName; range: string }[] = [
  { value: 'liked', icon: 'happy-outline', range: 'Scores 7.0 – 10' },
  { value: 'fine', icon: 'remove-circle-outline', range: 'Scores 4.0 – 6.9' },
  { value: 'disliked', icon: 'sad-outline', range: 'Scores 0 – 3.9' },
];

interface SentimentButtonsProps {
  onSelect: (sentiment: Sentiment) => void;
  /** Highlight the bucket the perfume is in today (changing how it was). */
  current?: Sentiment | null;
  disabled?: boolean;
}

export function sentimentColor(sentiment: Sentiment, colors: { scoreHigh: string; scoreMid: string; scoreLow: string }) {
  return sentiment === 'liked' ? colors.scoreHigh : sentiment === 'fine' ? colors.scoreMid : colors.scoreLow;
}

export function SentimentButtons({ onSelect, current, disabled }: SentimentButtonsProps) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.list}>
      {options.map((o) => {
        const color = sentimentColor(o.value, t.colors);
        const isCurrent = current === o.value;
        return (
          <Pressable
            key={o.value}
            disabled={disabled}
            onPress={() => {
              haptic.select();
              onSelect(o.value);
            }}
            accessibilityRole="button"
            accessibilityLabel={sentimentLabel[o.value]}
            accessibilityState={{ selected: isCurrent, disabled: !!disabled }}
            style={({ pressed }) => [styles.button, { borderColor: color }, pressed && { backgroundColor: t.colors.accentTint }, disabled && styles.disabled]}
          >
            <View style={[styles.iconCircle, { backgroundColor: t.isDark ? `${color}33` : `${color}1A` }]}>
              <Icon name={o.icon} size={28} color={color} />
            </View>
            <View style={styles.text}>
              <Text style={[styles.label, { color }]}>{sentimentLabel[o.value]}</Text>
              <Text style={styles.range}>
                {o.range}
                {isCurrent ? ' · current' : ''}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} />
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: {
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: t.radius.l,
    borderWidth: 1.5,
    backgroundColor: t.colors.card,
  },
  disabled: {
    opacity: 0.5,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 19,
    fontWeight: '700',
  },
  range: {
    ...t.type.meta,
    color: t.colors.muted,
  },
}));
