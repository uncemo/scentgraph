// Modal: pairwise comparison flow. Started with ?perfumeId=...&perfumeName=...&replace=0|1
// The modal opens the ranking session itself (POST /me/perfumes {status: "tried"}),
// then walks the binary search via POST /rank/{session_id}/answer until done.
// replace=1 removes an existing entry (want or tried) first, so the same screen handles re-ranks.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, answerRank, ApiError, errorMessage, getMyPerfumes, removeMyPerfume } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { estimateComparisons } from '@/lib/format';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Meniscus } from '@/components/Meniscus';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Chip } from '@/components/Chip';
import { SkeletonBlock } from '@/components/StateViews';
import type { Comparison, Perfume, RankStep } from '@/types/api';

type Phase =
  | { kind: 'starting' }
  | { kind: 'comparing'; sessionId: string; pair: Comparison }
  | { kind: 'done'; rankPosition: number; score: number }
  | { kind: 'error'; message: string; retry?: () => void };

function ChoiceCard({ perfume, onPress, disabled, isNew, chosen }: { perfume: Perfume; onPress: () => void; disabled: boolean; isNew: boolean; chosen: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: chosen ? 1.02 : 1, useNativeDriver: true, ...t.motion.spring }).start();
  }, [chosen, scale, t.motion.spring]);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Prefer ${perfume.name} by ${perfume.house.name}`}
      onPressIn={() => Animated.spring(scale, { toValue: 0.98, useNativeDriver: true, speed: 40, bounciness: 0 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, ...t.motion.spring }).start()}
      style={styles.flex}
    >
      <Animated.View style={[styles.card, chosen && styles.cardChosen, disabled && !chosen && styles.cardDisabled, { transform: [{ scale }] }]}>
        {isNew ? (
          <View style={styles.newTag}>
            <Text style={styles.newTagText}>New</Text>
          </View>
        ) : null}
        {chosen ? (
          <View style={styles.check}>
            <Icon name="checkmark" size={16} color={t.colors.onAmber} />
          </View>
        ) : null}
        <PerfumeImage perfume={perfume} size={84} height={104} />
        <View style={styles.cardText}>
          <Text style={styles.cardHouse} numberOfLines={1}>
            {perfume.house.name}
            {perfume.year ? ` · ${perfume.year}` : ''}
          </Text>
          <Text style={styles.cardName} numberOfLines={2}>
            {perfume.name}
          </Text>
          {perfume.accords?.length ? (
            <View style={styles.cardAccords}>
              {perfume.accords.slice(0, 3).map((a) => (
                <Chip key={a} label={a} family={a} size="sm" />
              ))}
            </View>
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

export default function RankModal() {
  const { perfumeId, perfumeName, replace } = useLocalSearchParams<{ perfumeId: string; perfumeName?: string; replace?: string }>();
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' });
  const [answering, setAnswering] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const started = useRef(false);
  const fade = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(0)).current;

  // Size of the list before this perfume joins → how many picks to expect.
  const tried = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried'), staleTime: 60_000 });
  // Freeze the size once known: the list is invalidated when ranking finishes and would otherwise count the new entry.
  const frozenSize = useRef<number | null>(null);
  if (frozenSize.current == null && tried.data) {
    frozenSize.current = tried.data.filter((p) => p.perfume.id !== perfumeId).length;
  }
  const listSize = frozenSize.current;
  const estimate = listSize == null ? null : Math.max(estimateComparisons(listSize), answered + 1);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
    queryClient.invalidateQueries({ queryKey: ['feed'] });
    queryClient.invalidateQueries({ queryKey: ['me'] });
    queryClient.invalidateQueries({ queryKey: ['myStats'] });
    queryClient.invalidateQueries({ queryKey: ['user'] });
    queryClient.invalidateQueries({ queryKey: ['perfume', perfumeId] });
    queryClient.invalidateQueries({ queryKey: ['discover'] });
  }

  function applyStep(step: RankStep, sessionId?: string) {
    if (step.done) {
      invalidate();
      haptic.success();
      setPhase({ kind: 'done', rankPosition: step.rank_position, score: step.score });
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, ...t.motion.springSoft }).start();
    } else {
      setPhase({ kind: 'comparing', sessionId: sessionId ?? step.session_id, pair: step.next_comparison });
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: t.motion.base, useNativeDriver: true }).start();
    }
  }

  async function start() {
    if (!perfumeId) return;
    setPhase({ kind: 'starting' });
    try {
      if (replace === '1') {
        try {
          await removeMyPerfume(perfumeId);
        } catch (e) {
          // 404 = nothing to remove; carry on.
          if (!(e instanceof ApiError && e.status === 404)) throw e;
        }
      }
      const res = await addMyPerfume({ perfume_id: perfumeId, status: 'tried' });
      const step = res as RankStep;
      if (step.done) invalidate();
      applyStep(step);
    } catch (e: unknown) {
      // 409 = already on the list; retrying won't help, so offer a re-rank instead.
      if (e instanceof ApiError && e.status === 409) {
        setPhase({
          kind: 'error',
          message: 'This one is already on your list. Re-rank it to place it again.',
          retry: () => {
            router.setParams({ replace: '1' });
            startWithReplace();
          },
        });
        return;
      }
      setPhase({ kind: 'error', message: errorMessage(e), retry: start });
    }
  }

  async function startWithReplace() {
    setPhase({ kind: 'starting' });
    try {
      try {
        await removeMyPerfume(perfumeId);
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) throw e;
      }
      const res = await addMyPerfume({ perfume_id: perfumeId, status: 'tried' });
      applyStep(res as RankStep);
    } catch (e) {
      setPhase({ kind: 'error', message: errorMessage(e), retry: startWithReplace });
    }
  }

  useEffect(() => {
    if (started.current || !perfumeId) return;
    started.current = true;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfumeId]);

  async function choose(winnerId: string) {
    if (phase.kind !== 'comparing' || answering) return;
    const current = phase;
    setAnswering(true);
    setChosenId(winnerId);
    haptic.tap();
    try {
      const step = await answerRank(current.sessionId, winnerId);
      // Let the chosen state read for a beat before the next pair fades in.
      await new Promise((r) => setTimeout(r, 180));
      setAnswered((n) => n + 1);
      setChosenId(null);
      applyStep(step, current.sessionId);
    } catch (e) {
      haptic.error();
      setChosenId(null);
      // The comparison wasn't recorded; retry puts the same pair back on screen.
      setPhase({
        kind: 'error',
        message: errorMessage(e),
        retry: () => setPhase(current),
      });
    } finally {
      setAnswering(false);
    }
  }

  function close() {
    router.back();
  }

  const progressText =
    phase.kind !== 'comparing'
      ? ''
      : estimate != null
        ? `Pick ${answered + 1} of ~${estimate}`
        : answered === 0
          ? 'A few quick picks'
          : `${answered} ${answered === 1 ? 'pick' : 'picks'} so far`;
  const progressFraction = estimate ? Math.min(0.95, answered / estimate) : 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.topBar}>
        <View style={styles.topText}>
          <Text style={styles.kicker}>Ranking</Text>
          <Text style={styles.subject} numberOfLines={1}>
            {perfumeName ?? 'your perfume'}
          </Text>
        </View>
        <IconButton icon="close" onPress={close} accessibilityLabel="Close ranking" />
      </View>

      {phase.kind === 'comparing' ? (
        <View style={styles.progress} accessibilityLabel={progressText}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(6, progressFraction * 100)}%` }]} />
          </View>
          <Text style={styles.progressText}>{progressText}</Text>
        </View>
      ) : null}

      {phase.kind === 'starting' && (
        <View style={styles.body}>
          <Text style={styles.question}>Which do you prefer?</Text>
          <Text style={styles.hint}>Setting up your comparisons…</Text>
          <View style={styles.cards}>
            <SkeletonBlock width="100%" height={136} radius={20} />
            <View style={styles.vsRow}>
              <View style={styles.vsLine} />
              <Text style={styles.vs}>or</Text>
              <View style={styles.vsLine} />
            </View>
            <SkeletonBlock width="100%" height={136} radius={20} />
          </View>
        </View>
      )}

      {phase.kind === 'comparing' && (
        <Animated.View style={[styles.body, { opacity: fade }]}>
          <Text style={styles.question} accessibilityRole="header">
            Which do you prefer?
          </Text>
          <Text style={styles.hint}>Go with your gut. You can always re-rank later.</Text>
          <View style={styles.cards}>
            <ChoiceCard perfume={phase.pair.a} onPress={() => choose(phase.pair.a.id)} disabled={answering} isNew={phase.pair.a.id === perfumeId} chosen={chosenId === phase.pair.a.id} />
            <View style={styles.vsRow}>
              <View style={styles.vsLine} />
              <Text style={styles.vs}>or</Text>
              <View style={styles.vsLine} />
            </View>
            <ChoiceCard perfume={phase.pair.b} onPress={() => choose(phase.pair.b.id)} disabled={answering} isNew={phase.pair.b.id === perfumeId} chosen={chosenId === phase.pair.b.id} />
          </View>
        </Animated.View>
      )}

      {phase.kind === 'done' && (
        <View style={styles.body}>
          <Animated.View style={[styles.doneCard, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }], opacity: pop }]}>
            <View style={styles.doneGlow} />
            <Meniscus score={phase.score} size={112} />
            <Text style={styles.doneKicker}>Slotted in at</Text>
            <Text style={styles.donePosition} accessibilityRole="header">
              #{phase.rankPosition}
            </Text>
            <Text style={styles.doneHint}>
              {perfumeName ?? 'It'} is number {phase.rankPosition}
              {listSize != null ? ` of ${listSize + 1}` : ''} in your list, scoring {phase.score.toFixed(1)}.
              {answered > 0 ? ` ${answered} ${answered === 1 ? 'pick' : 'picks'} — that's all it took.` : ''}
            </Text>
          </Animated.View>
          <View style={styles.doneActions}>
            <Button label="See my list" icon="podium-outline" onPress={() => router.replace('/my-perfumes')} />
            <Button label="Rank another" icon="search-outline" variant="secondary" onPress={() => router.replace('/')} />
            <Button label="Done" variant="ghost" onPress={close} />
          </View>
        </View>
      )}

      {phase.kind === 'error' && (
        <View style={styles.body}>
          <View style={styles.errorIcon}>
            <Icon name="alert-circle-outline" size={28} color={t.colors.danger} />
          </View>
          <Text style={styles.question} accessibilityRole="header">
            Couldn't rank
          </Text>
          <Text style={styles.errorText}>{phase.message}</Text>
          <View style={styles.doneActions}>
            {phase.retry ? <Button label={phase.message.includes('already') ? 'Re-rank it' : 'Try again'} icon="refresh" onPress={phase.retry} /> : null}
            <Button label="Close" variant={phase.retry ? 'ghost' : 'primary'} onPress={close} />
          </View>
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
    paddingHorizontal: t.spacing.gutter,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  topText: {
    flex: 1,
  },
  kicker: {
    ...t.type.eyebrow,
    color: t.colors.amber,
  },
  subject: {
    fontFamily: t.fonts.serif,
    fontSize: 18,
    color: t.colors.ink,
    marginTop: 2,
  },
  progress: {
    marginTop: 16,
    gap: 6,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.paperDeep,
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.amber,
  },
  progressText: {
    fontSize: 12,
    color: t.colors.muted,
    textAlign: 'right',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 24,
  },
  question: {
    fontFamily: t.fonts.serifBold,
    fontSize: 28,
    color: t.colors.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  hint: {
    marginTop: 6,
    fontSize: 14,
    color: t.colors.muted,
    textAlign: 'center',
  },
  cards: {
    marginTop: 24,
    gap: 4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: t.colors.card,
    borderWidth: 1.5,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    padding: 16,
    minHeight: 136,
    ...t.shadow.card,
  },
  cardChosen: {
    borderColor: t.colors.amber,
    backgroundColor: t.colors.amberTint,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  newTag: {
    position: 'absolute',
    top: 10,
    right: 12,
    backgroundColor: t.colors.ink,
    borderRadius: t.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newTagText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: t.colors.onInk,
  },
  check: {
    position: 'absolute',
    top: 10,
    left: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: t.colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  cardText: {
    flex: 1,
    gap: 4,
  },
  cardHouse: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: t.colors.muted,
  },
  cardName: {
    fontFamily: t.fonts.serif,
    fontSize: 20,
    color: t.colors.ink,
    lineHeight: 25,
  },
  cardAccords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
  },
  vsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  vsLine: {
    flex: 1,
    height: 1,
    backgroundColor: t.colors.hairline,
  },
  vs: {
    fontFamily: t.fonts.serifLight,
    fontSize: 14,
    color: t.colors.muted,
  },
  doneCard: {
    alignItems: 'center',
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.xl,
    padding: 28,
    overflow: 'hidden',
    ...t.shadow.card,
  },
  doneGlow: {
    position: 'absolute',
    top: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: t.colors.amberSoft,
    opacity: t.isDark ? 0.7 : 0.5,
  },
  doneKicker: {
    marginTop: 20,
    ...t.type.eyebrow,
    color: t.colors.muted,
  },
  donePosition: {
    fontFamily: t.fonts.serifBold,
    fontSize: 64,
    lineHeight: 70,
    color: t.colors.amber,
    letterSpacing: -2,
  },
  doneHint: {
    marginTop: 8,
    fontSize: 15,
    color: t.colors.ink2,
    textAlign: 'center',
    lineHeight: 22,
  },
  doneActions: {
    marginTop: 24,
    gap: 6,
  },
  errorIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: t.colors.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorText: {
    marginTop: 8,
    fontSize: 15,
    color: t.colors.muted,
    textAlign: 'center',
    lineHeight: 22,
  },
}));
