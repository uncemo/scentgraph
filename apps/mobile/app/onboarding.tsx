// First-launch onboarding: three swipeable cards, shown once (persisted in AsyncStorage).
import { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { setOnboardingSeen } from '@/lib/storage';
import { Button } from '@/components/Button';
import { Bottle } from '@/components/Bottle';
import { Icon, IconName } from '@/components/Icon';
import { ScorePill } from '@/components/Chip';
import { haptic } from '@/lib/haptics';

const CARDS: { icon: IconName; eyebrow: string; title: string; body: string }[] = [
  {
    icon: 'podium-outline',
    eyebrow: 'Ranking, not rating',
    title: 'Your list, one pick at a time.',
    body: 'Mark a perfume as tried and we ask a few quick questions: "which do you prefer, this or that?" Each answer slots it into your personal ranking.',
  },
  {
    icon: 'star-outline',
    eyebrow: 'Why no stars',
    title: 'Everyone’s 4 stars means something else.',
    body: 'Comparisons are honest in a way stars never are. Your score (0–10) is computed from where a perfume sits in your list, so it always reflects what you actually prefer.',
  },
  {
    icon: 'lock-closed-outline',
    eyebrow: 'Your data',
    title: 'Rankings are yours.',
    body: 'Only your username, display name and the perfumes you choose to share are public. Comparisons stay private and are never sold. Sign-in is handled by Supabase; we never see your password.',
  },
];

export default function Onboarding() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const last = index === CARDS.length - 1;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) {
      setIndex(i);
      haptic.select();
    }
  }

  async function finish(target: '/sign-in' | '/sign-up') {
    haptic.tap();
    await setOnboardingSeen();
    router.replace(target);
  }

  function next() {
    if (last) {
      finish('/sign-up');
      return;
    }
    scroll.current?.scrollTo({ x: (index + 1) * width, animated: true });
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.blob} pointerEvents="none" />
      <View style={styles.top}>
        <View style={styles.brand}>
          <Bottle houseName="ScentGraph" size={26} tint={t.colors.amber} plain />
          <Text style={styles.wordmark}>ScentGraph</Text>
        </View>
        <Pressable onPress={() => finish('/sign-in')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Skip introduction" style={styles.skip}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        onScroll={onScroll}
        scrollEventThrottle={64}
        style={styles.pager}
      >
        {CARDS.map((c, i) => (
          <View key={c.eyebrow} style={[styles.card, { width }]} accessibilityLabel={`${i + 1} of ${CARDS.length}: ${c.title}`}>
            <View style={styles.illustration}>
              {i === 0 ? <Illustration0 /> : i === 1 ? <Illustration1 /> : <Illustration2 />}
            </View>
            <View style={styles.text}>
              <View style={styles.eyebrowRow}>
                <Icon name={c.icon} size={14} color={t.colors.amber} />
                <Text style={styles.eyebrow}>{c.eyebrow}</Text>
              </View>
              <Text style={styles.title} accessibilityRole="header">
                {c.title}
              </Text>
              <Text style={styles.body}>{c.body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Page ${index + 1} of ${CARDS.length}`}>
          {CARDS.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
        <Button label={last ? 'Get started' : 'Next'} icon={last ? undefined : 'arrow-forward'} onPress={next} />
        {last ? <Button label="I already have an account" variant="ghost" onPress={() => finish('/sign-in')} /> : <View style={{ height: 54 }} />}
      </View>
    </View>
  );
}

function Illustration0() {
  const styles = useStyles();
  return (
    <View style={styles.illuRow}>
      <View style={styles.illuCard}>
        <Bottle houseName="Maison A" size={52} />
      </View>
      <Text style={styles.illuOr}>or</Text>
      <View style={[styles.illuCard, styles.illuCardChosen]}>
        <Bottle houseName="House B" size={52} />
        <View style={styles.illuCheck}>
          <Icon name="checkmark" size={14} color="#FFFFFF" />
        </View>
      </View>
    </View>
  );
}

function Illustration1() {
  const styles = useStyles();
  const rows = [
    { name: 'Your #1', score: 9.4 },
    { name: 'Your #2', score: 8.1 },
    { name: 'Your #3', score: 6.9 },
  ];
  return (
    <View style={styles.illuList}>
      {rows.map((r, i) => (
        <View key={r.name} style={styles.illuListRow}>
          <View style={[styles.illuRank, i === 0 && styles.illuRankTop]}>
            <Text style={[styles.illuRankText, i === 0 && { color: '#FFFFFF' }]}>{i + 1}</Text>
          </View>
          <Bottle houseName={`House ${i}`} size={24} />
          <Text style={styles.illuName}>{r.name}</Text>
          <ScorePill score={r.score} size="sm" />
        </View>
      ))}
    </View>
  );
}

function Illustration2() {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.illuLock}>
      <Icon name="shield-checkmark-outline" size={64} color={t.colors.amber} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    top: -140,
    right: -120,
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: t.colors.amberSoft,
    opacity: 0.5,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontFamily: t.fonts.serifBold,
    fontSize: 18,
    color: t.colors.amber,
  },
  skip: {
    minHeight: 44,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 15,
    color: t.colors.muted,
  },
  pager: {
    flex: 1,
  },
  card: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 32,
  },
  illustration: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    gap: 12,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    ...t.type.eyebrow,
    color: t.colors.amber,
  },
  title: {
    fontFamily: t.fonts.serifBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: t.colors.ink,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: t.colors.ink2,
  },
  footer: {
    paddingHorizontal: 28,
    gap: 10,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: t.colors.hairlineStrong,
  },
  dotActive: {
    width: 20,
    backgroundColor: t.colors.amber,
  },
  illuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  illuCard: {
    width: 120,
    height: 150,
    borderRadius: t.radius.l,
    backgroundColor: t.colors.card,
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...t.shadow.card,
  },
  illuCardChosen: {
    borderColor: t.colors.amber,
    backgroundColor: t.colors.amberTint,
  },
  illuCheck: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: t.colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illuOr: {
    fontFamily: t.fonts.serifLight,
    fontSize: 15,
    color: t.colors.muted,
  },
  illuList: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: t.colors.card,
    borderRadius: t.radius.l,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    padding: 12,
    gap: 10,
    ...t.shadow.card,
  },
  illuListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  illuRank: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: t.colors.paperDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illuRankTop: {
    backgroundColor: t.colors.amber,
  },
  illuRankText: {
    fontFamily: t.fonts.serifBold,
    fontSize: 12,
    color: t.colors.ink2,
  },
  illuName: {
    flex: 1,
    fontFamily: t.fonts.serif,
    fontSize: 15,
    color: t.colors.ink,
  },
  illuLock: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: t.colors.amberTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
