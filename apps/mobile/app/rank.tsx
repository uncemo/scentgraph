// Rank flow (Beli "Add → sentiment → compare"), presented as a modal. Open with
//   router.push({ pathname: '/rank', params: { perfume_id } })        (`perfumeId` still accepted)
//   … params: { perfume_id, change: '1' }  from the perfume page's "Change" on a ranked perfume.
// 1. "How was it?" — pick a sentiment bucket (liked / fine / disliked).
// 2. Pairwise comparisons inside that bucket, "Too tough to call" places it at the midpoint.
// 3. Result: score ring, "Ranked #3 of 12", notes field, Done.
// Changing a ranked perfume (`change=1`, or POST → 409): PATCH {sentiment} returns a RankProgress
// (resume its comparisons, or done at once) — or the unchanged row when the bucket is the same,
// which shows the result step with a "No change" note.
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, answerRank, ApiError, errorMessage, getMyPerfumes, getPerfume, isRankStep, updateMyPerfume } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { webInputReset } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { estimateComparisons } from '@/lib/format';
import { Header, HeaderButton } from '@/components/Header';
import { PerfumeImage } from '@/components/PerfumeImage';
import { ScoreRing } from '@/components/ScoreRing';
import { PillButton } from '@/components/PillButton';
import { Icon } from '@/components/Icon';
import { SkeletonBlock } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import { SentimentButtons, sentimentColor } from '@/components/rank/SentimentButtons';
import { CompareCard } from '@/components/rank/CompareCard';
import type { Comparison, RankStep, Sentiment, UserPerfume } from '@/types/api';

type Phase =
  | { kind: 'sentiment' }
  | { kind: 'starting'; sentiment: Sentiment }
  | { kind: 'comparing'; sentiment: Sentiment; sessionId: string; pair: Comparison }
  | { kind: 'done'; sentiment: Sentiment; rankPosition: number; score: number; noChange?: boolean }
  | { kind: 'error'; message: string; retry?: () => void };

const bucketLabel: Record<Sentiment, string> = {
  liked: 'Comparing with perfumes you liked',
  fine: 'Comparing with perfumes you found fine',
  disliked: "Comparing with perfumes you didn't like",
};

const REVIEW_MAX = 600;

export default function RankModal() {
  const params = useLocalSearchParams<{ perfume_id?: string; perfumeId?: string; name?: string; perfumeName?: string; change?: string }>();
  const perfumeId = params.perfume_id ?? params.perfumeId ?? '';
  const changeMode = params.change === '1';
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>({ kind: 'sentiment' });
  const [answering, setAnswering] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(0)).current;

  const detail = useQuery({ queryKey: ['perfume', perfumeId], queryFn: () => getPerfume(perfumeId), enabled: !!perfumeId });
  const tried = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried') });
  const perfumeName = detail.data?.name ?? params.name ?? params.perfumeName ?? 'this perfume';
  const currentSentiment = detail.data?.me?.status === 'tried' ? (detail.data.me.sentiment ?? null) : null;

  // Bucket size before this perfume joins → how many picks to expect.
  const frozenBucket = useRef<number | null>(null);
  function bucketSize(sentiment: Sentiment) {
    if (frozenBucket.current == null && tried.data) {
      frozenBucket.current = tried.data.filter((p) => p.perfume.id !== perfumeId && p.sentiment === sentiment).length;
    }
    return frozenBucket.current;
  }

  // Seed the notes field with an existing review (re-rank keeps it).
  useEffect(() => {
    const existing = detail.data?.me?.review ?? '';
    setNotes((n) => (n ? n : existing));
    setSavedNotes(existing);
  }, [detail.data?.me?.review]);

  function invalidate() {
    for (const key of [['myPerfumes'], ['feed'], ['me'], ['myStats'], ['user'], ['userPerfumes'], ['userStats'], ['perfume', perfumeId], ['leaderboard'], ['recs'], ['featuredLists'], ['featuredList'], ['discover']]) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  }

  /** Starting state from a RankProgress (POST/PATCH result) or a later answer. */
  function applyStep(step: RankStep, sentiment: Sentiment, sessionId?: string) {
    const bucket = step.sentiment ?? sentiment;
    if (step.done) {
      invalidate();
      haptic.success();
      setPhase({ kind: 'done', sentiment: bucket, rankPosition: step.rank_position, score: step.score });
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, ...t.motion.springSoft }).start();
    } else {
      setPhase({ kind: 'comparing', sentiment: bucket, sessionId: sessionId ?? step.session_id, pair: step.next_comparison });
      fade.setValue(0);
      Animated.timing(fade, { toValue: 1, duration: t.motion.base, useNativeDriver: true }).start();
    }
  }

  /** PATCH result: a RankProgress to resume, or the unchanged row when the bucket is the same. */
  function applyChange(res: RankStep | UserPerfume, sentiment: Sentiment) {
    if (isRankStep(res)) {
      applyStep(res, sentiment);
      return;
    }
    haptic.success();
    setPhase({ kind: 'done', sentiment: res.sentiment ?? sentiment, rankPosition: res.rank_position ?? 0, score: res.score ?? 0, noChange: true });
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, ...t.motion.springSoft }).start();
  }

  async function start(sentiment: Sentiment) {
    if (!perfumeId) return;
    setPhase({ kind: 'starting', sentiment });
    bucketSize(sentiment);
    try {
      try {
        applyStep(await addMyPerfume({ perfume_id: perfumeId, status: 'tried', sentiment }), sentiment);
      } catch (e) {
        // 409 = already ranked: change the sentiment instead (same bucket → "No change").
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        applyChange(await updateMyPerfume(perfumeId, { sentiment }), sentiment);
      }
    } catch (e) {
      haptic.error();
      setPhase({ kind: 'error', message: errorMessage(e), retry: () => start(sentiment) });
    }
  }

  /** "Change" on a ranked perfume: PATCH the sentiment and resume the session it returns. */
  async function change(sentiment: Sentiment) {
    if (!perfumeId) return;
    setPhase({ kind: 'starting', sentiment });
    bucketSize(sentiment);
    try {
      applyChange(await updateMyPerfume(perfumeId, { sentiment }), sentiment);
    } catch (e) {
      haptic.error();
      setPhase({ kind: 'error', message: errorMessage(e), retry: () => change(sentiment) });
    }
  }

  async function answer(winnerId: string | null) {
    if (phase.kind !== 'comparing' || answering) return;
    const current = phase;
    setAnswering(true);
    setChosenId(winnerId);
    if (winnerId) haptic.tap();
    else haptic.warning();
    try {
      const step = await answerRank(current.sessionId, winnerId ? winnerId : { too_tough: true });
      // Let the chosen state read for a beat before the next pair fades in.
      await new Promise((r) => setTimeout(r, 180));
      setAnswered((n) => n + 1);
      setChosenId(null);
      applyStep(step, current.sentiment, current.sessionId);
    } catch (e) {
      haptic.error();
      setChosenId(null);
      // Nothing was recorded; retry puts the same pair back on screen.
      setPhase({ kind: 'error', message: errorMessage(e), retry: () => setPhase(current) });
    } finally {
      setAnswering(false);
    }
  }

  async function saveNotes() {
    const text = notes.trim();
    if (text === savedNotes.trim()) return;
    setSavingNotes(true);
    try {
      await updateMyPerfume(perfumeId, { review: text });
      setSavedNotes(text);
      haptic.success();
      toast.success(text ? 'Notes saved' : 'Notes removed');
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['perfume', perfumeId] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
    } catch (e) {
      haptic.error();
      toast.error(errorMessage(e), { action: { label: 'Retry', onPress: saveNotes } });
    } finally {
      setSavingNotes(false);
    }
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/lists');
  }

  const sentiment = phase.kind === 'sentiment' || phase.kind === 'error' ? null : phase.sentiment;
  const bucket = sentiment ? frozenBucket.current : null;
  const estimate = bucket == null ? null : Math.max(estimateComparisons(bucket), answered + 1);
  const progressText = estimate != null ? `Pick ${answered + 1} of ~${estimate}` : answered === 0 ? 'A few quick picks' : `${answered} ${answered === 1 ? 'pick' : 'picks'} so far`;
  const totalTried = tried.data?.length ?? null;
  const notesDirty = notes.trim() !== savedNotes.trim();
  const headerTitle = phase.kind === 'done' ? 'Ranked' : phase.kind === 'sentiment' ? 'How was it?' : 'Rank';

  return (
    <View style={styles.screen}>
      <Header
        title={headerTitle}
        subtitle={perfumeName}
        noInset={Platform.OS === 'ios'}
        left={<View />}
        right={<HeaderButton icon="close" onPress={close} accessibilityLabel="Close ranking" />}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* subject */}
        {phase.kind !== 'comparing' ? (
          <View style={styles.subject}>
            {detail.data ? (
              <PerfumeImage perfume={detail.data} size={72} height={88} tile />
            ) : (
              <SkeletonBlock width={72} height={88} radius={12} />
            )}
            <View style={styles.subjectText}>
              <Text style={styles.subjectName} numberOfLines={2}>
                {perfumeName}
              </Text>
              {detail.data ? (
                <Text style={styles.subjectMeta} numberOfLines={1}>
                  {[detail.data.house.name, detail.data.concentration, detail.data.year].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {phase.kind === 'sentiment' ? (
          <View style={styles.step}>
            <Text style={styles.question} accessibilityRole="header">
              How was it?
            </Text>
            <Text style={styles.hint}>{currentSentiment ? 'Pick again to change how it was and re-rank it.' : 'Your pick sets the score range; a few comparisons place it exactly.'}</Text>
            <SentimentButtons onSelect={changeMode && currentSentiment ? change : start} current={currentSentiment} disabled={changeMode && detail.isPending} />
          </View>
        ) : null}

        {phase.kind === 'starting' ? (
          <View style={styles.step}>
            <Text style={styles.bucket}>{bucketLabel[phase.sentiment]}</Text>
            <Text style={styles.question}>Which do you prefer?</Text>
            <Text style={styles.hint}>Setting up your comparisons…</Text>
            <View style={styles.pair}>
              <SkeletonBlock width="48%" height={250} radius={16} />
              <SkeletonBlock width="48%" height={250} radius={16} />
            </View>
          </View>
        ) : null}

        {phase.kind === 'comparing' ? (
          <Animated.View style={[styles.step, { opacity: fade }]}>
            <View style={styles.bucketRow}>
              <View style={[styles.bucketDot, { backgroundColor: sentimentColor(phase.sentiment, t.colors) }]} />
              <Text style={styles.bucket}>{bucketLabel[phase.sentiment]}</Text>
            </View>
            <Text style={styles.question} accessibilityRole="header">
              Which do you prefer?
            </Text>
            <Text style={styles.hint} accessibilityLabel={progressText}>
              {progressText} · go with your gut
            </Text>
            <View style={styles.pair}>
              <CompareCard perfume={phase.pair.a} onPress={() => answer(phase.pair.a.id)} disabled={answering} isNew={phase.pair.a.id === perfumeId} chosen={chosenId === phase.pair.a.id} />
              <CompareCard perfume={phase.pair.b} onPress={() => answer(phase.pair.b.id)} disabled={answering} isNew={phase.pair.b.id === perfumeId} chosen={chosenId === phase.pair.b.id} />
            </View>
            <View style={styles.tooTough}>
              <PillButton label="Too tough to call" variant="ghost" icon="remove-outline" onPress={() => answer(null)} disabled={answering} haptics={false} />
              <Text style={styles.tooToughHint}>Places it between the two and finishes.</Text>
            </View>
          </Animated.View>
        ) : null}

        {phase.kind === 'done' ? (
          <View style={styles.step}>
            <Animated.View style={[styles.result, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
              <ScoreRing score={phase.score} size={96} />
              <Text style={styles.resultTitle} accessibilityRole="header">
                Ranked #{phase.rankPosition}
                {totalTried != null && totalTried > 0 ? ` of ${totalTried}` : ''}
              </Text>
              <Text style={styles.resultMeta}>
                {phase.noChange ? 'No change' : answered === 0 ? 'No comparisons needed' : `${answered} ${answered === 1 ? 'comparison' : 'comparisons'}`} · {bucketLabel[phase.sentiment].replace('Comparing with ', '')}
              </Text>
              {phase.noChange ? <Text style={styles.resultNote}>Already in this bucket, so its rank and score stayed the same.</Text> : null}
            </Animated.View>

            <View style={styles.notesBlock}>
              <Text style={styles.notesLabel}>Notes</Text>
              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="How does it wear? When would you reach for it?"
                placeholderTextColor={t.colors.muted}
                selectionColor={t.colors.accent}
                multiline
                maxLength={REVIEW_MAX}
                accessibilityLabel="Notes"
              />
              <View style={styles.notesFoot}>
                <Text style={styles.notesCount}>
                  {notes.length}/{REVIEW_MAX}
                </Text>
                <PillButton label={savedNotes && !notesDirty ? 'Saved' : 'Save notes'} size="sm" variant="outlined" onPress={saveNotes} loading={savingNotes} disabled={!notesDirty} />
              </View>
            </View>

            <View style={styles.actions}>
              <PillButton label="Done" size="lg" fullWidth onPress={close} />
              <PillButton label="See my list" variant="ghost" icon="list-outline" onPress={() => router.replace('/lists?tab=tried')} />
            </View>
          </View>
        ) : null}

        {phase.kind === 'error' ? (
          <View style={styles.step}>
            <View style={styles.errorIcon}>
              <Icon name="alert-circle-outline" size={28} color={t.colors.danger} />
            </View>
            <Text style={styles.question} accessibilityRole="header">
              Couldn't rank
            </Text>
            <Text style={styles.hint}>{phase.message}</Text>
            <View style={styles.actions}>
              {phase.retry ? <PillButton label="Try again" icon="refresh" size="lg" fullWidth onPress={phase.retry} /> : null}
              <PillButton label="Close" variant="ghost" onPress={close} />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  content: {
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 16,
    gap: 20,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  subject: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  subjectText: {
    flex: 1,
    gap: 3,
  },
  subjectName: {
    ...t.type.h3,
    fontSize: 20,
    color: t.colors.ink,
  },
  subjectMeta: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  step: {
    gap: 8,
  },
  question: {
    ...t.type.h1,
    color: t.colors.ink,
    textAlign: 'center',
    marginTop: 8,
  },
  hint: {
    ...t.type.bodySm,
    color: t.colors.muted,
    textAlign: 'center',
    marginBottom: 12,
  },
  bucketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bucketDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bucket: {
    ...t.type.eyebrow,
    color: t.colors.accent,
    textAlign: 'center',
  },
  pair: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  tooTough: {
    alignItems: 'center',
    marginTop: 8,
    gap: 2,
  },
  tooToughHint: {
    ...t.type.caption,
    color: t.colors.muted,
  },
  result: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  resultTitle: {
    ...t.type.h1,
    color: t.colors.ink,
    textAlign: 'center',
  },
  resultMeta: {
    ...t.type.meta,
    color: t.colors.muted,
    textAlign: 'center',
  },
  resultNote: {
    ...t.type.caption,
    color: t.colors.muted,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  notesBlock: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: t.colors.hairline,
    paddingTop: 16,
  },
  notesLabel: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  notesInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: t.colors.hairlineStrong,
    borderRadius: t.radius.m,
    padding: 12,
    ...t.type.body,
    color: t.colors.ink,
    textAlignVertical: 'top',
    ...webInputReset,
  },
  notesFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notesCount: {
    ...t.type.caption,
    color: t.colors.muted,
  },
  actions: {
    marginTop: 12,
    gap: 8,
    alignItems: 'center',
  },
  errorIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: t.colors.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
}));
