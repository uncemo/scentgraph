// First-launch onboarding (Beli-style): three swipeable white cards with teal accents, shown once
// (persisted in AsyncStorage as sg.onboarding.seen.v1).
import { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles, useTheme } from '@/lib/theme';
import { setOnboardingSeen } from '@/lib/storage';
import { haptic } from '@/lib/haptics';
import { PillButton } from '@/components/PillButton';
import { Bottle } from '@/components/Bottle';
import { Icon, IconName } from '@/components/Icon';
import { ScoreRing } from '@/components/ScoreRing';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';

const CARDS: { icon: IconName; eyebrow: string; title: string; body: string }[] = [
  {
    icon: 'add-circle-outline',
    eyebrow: 'Rank, don’t rate',
    title: 'Your perfumes, in order.',
    body: 'Stars mean something different to everyone. Instead, tell us how a perfume was — liked it, fine, didn’t like it — then pick between two. Each answer slots it into your own ranked list with a score out of 10.',
  },
  {
    icon: 'people-outline',
    eyebrow: 'See what friends love',
    title: 'A feed of real noses.',
    body: 'Follow friends and see what they rank, what they want to try and what they wrote about it. Every perfume page shows your score, your friends’ and the community’s side by side.',
  },
  {
    icon: 'sparkles-outline',
    eyebrow: 'Discover your next scent',
    title: 'Recs built from your list.',
    body: 'The more you rank, the better we know your taste in accords, notes and houses. Browse featured lists, trending scents and recommendations picked for you.',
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
    const i = Math.min(CARDS.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width)));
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
      <View style={styles.top}>
        <View style={styles.brand}>
          <Bottle houseName="ScentGraph" size={24} tint={t.colors.accent} plain />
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
            <View style={styles.illustration}>{i === 0 ? <IllustrationRank /> : i === 1 ? <IllustrationFriends /> : <IllustrationDiscover />}</View>
            <View style={styles.text}>
              <View style={styles.eyebrowRow}>
                <Icon name={c.icon} size={16} color={t.colors.accent} />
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
        <PillButton label={last ? 'Get started' : 'Next'} trailingIcon={last ? undefined : 'arrow-forward'} size="lg" fullWidth onPress={next} />
        {last ? <PillButton label="I already have an account" variant="ghost" size="lg" fullWidth haptics={false} onPress={() => finish('/sign-in')} /> : <View style={{ height: 48 }} />}
      </View>
    </View>
  );
}

/** Card 1: "Which do you prefer?" two perfume cards, the right one chosen. */
function IllustrationRank() {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.illuBox}>
      <Text style={styles.illuQuestion}>Which do you prefer?</Text>
      <View style={styles.illuRow}>
        <View style={styles.illuCard}>
          <Bottle houseName="Maison A" size={44} />
          <Text style={styles.illuCardName}>Bois d’Été</Text>
        </View>
        <View style={[styles.illuCard, styles.illuCardChosen]}>
          <Bottle houseName="House B" size={44} />
          <Text style={styles.illuCardName}>Nuit Verte</Text>
          <View style={styles.illuCheck}>
            <Icon name="checkmark" size={14} color={t.colors.onAccent} />
          </View>
        </View>
      </View>
      <Text style={styles.illuTooTough}>Too tough to call</Text>
    </View>
  );
}

/** Card 2: a feed row — avatar, "Judy ranked Sauvage", score ring. */
function IllustrationFriends() {
  const styles = useStyles();
  const rows = [
    { user: 'judy', name: 'Judy', perfume: 'Sauvage', score: 8.6 },
    { user: 'eliot', name: 'Eliot', perfume: 'Portrait of a Lady', score: 9.4 },
    { user: 'mara', name: 'Mara', perfume: 'Light Blue', score: 6.2 },
  ];
  return (
    <View style={styles.illuList}>
      {rows.map((r, i) => (
        <View key={r.user} style={[styles.illuFeedRow, i < rows.length - 1 && styles.illuDivider]}>
          <Avatar username={r.user} name={r.name} size={36} />
          <Text style={styles.illuSentence} numberOfLines={1}>
            <Text style={styles.illuStrong}>{r.name}</Text> ranked <Text style={styles.illuStrong}>{r.perfume}</Text>
          </Text>
          <ScoreRing score={r.score} size="s" />
        </View>
      ))}
    </View>
  );
}

/** Card 3: scent-profile chips and the three rings. */
function IllustrationDiscover() {
  const styles = useStyles();
  return (
    <View style={styles.illuBox}>
      <Text style={styles.illuQuestion}>Your scent profile</Text>
      <View style={styles.illuChips}>
        {['woody', 'citrus', 'amber', 'fresh spicy', 'vanilla'].map((a) => (
          <Chip key={a} label={a} family={a} size="sm" />
        ))}
      </View>
      <View style={styles.illuRings}>
        <ScoreRing score={9.1} size="m" label="You" />
        <ScoreRing score={8.4} size="m" label="Friends" count={3} />
        <ScoreRing score={7.7} size="m" label="Community" count={2400} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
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
    fontWeight: '700',
    fontSize: 18,
    letterSpacing: -0.3,
    color: t.colors.accent,
  },
  skip: {
    minHeight: 44,
    justifyContent: 'center',
  },
  skipText: {
    ...t.type.body,
    fontWeight: '600',
    color: t.colors.accent,
  },
  pager: {
    flex: 1,
  },
  card: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 28,
  },
  illustration: {
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    gap: 10,
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrow: {
    ...t.type.eyebrow,
    color: t.colors.accent,
  },
  title: {
    ...t.type.display,
    fontSize: 30,
    lineHeight: 36,
    color: t.colors.ink,
  },
  body: {
    ...t.type.body,
    fontSize: 16,
    lineHeight: 24,
    color: t.colors.ink2,
  },
  footer: {
    paddingHorizontal: 28,
    gap: 10,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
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
    backgroundColor: t.colors.accent,
  },
  illuBox: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 14,
  },
  illuQuestion: {
    ...t.type.title,
    color: t.colors.ink,
  },
  illuRow: {
    flexDirection: 'row',
    gap: 12,
  },
  illuCard: {
    width: 128,
    height: 148,
    borderRadius: t.radius.l,
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  illuCardChosen: {
    borderColor: t.colors.accent,
    borderWidth: 2,
    backgroundColor: t.colors.accentTint,
  },
  illuCardName: {
    ...t.type.meta,
    fontWeight: '600',
    color: t.colors.ink,
  },
  illuCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: t.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illuTooTough: {
    ...t.type.meta,
    fontWeight: '600',
    color: t.colors.accent,
  },
  illuList: {
    width: '100%',
    maxWidth: 340,
    borderRadius: t.radius.l,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    backgroundColor: t.colors.card,
    paddingHorizontal: 14,
  },
  illuFeedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 60,
  },
  illuDivider: {
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  illuSentence: {
    flex: 1,
    ...t.type.body,
    color: t.colors.ink2,
  },
  illuStrong: {
    fontWeight: '700',
    color: t.colors.ink,
  },
  illuChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  illuRings: {
    flexDirection: 'row',
    gap: 28,
    marginTop: 6,
  },
}));
