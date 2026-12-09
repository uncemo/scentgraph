import { useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addMyPerfume, ApiError, errorMessage, getPerfume, removeMyPerfume } from '@/lib/api';
import { makeStyles, useTheme } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { capitalize, plural, shareText } from '@/lib/format';
import { PerfumeImage } from '@/components/PerfumeImage';
import { Meniscus } from '@/components/Meniscus';
import { Chip, RatingPill, ScorePill, formatCount } from '@/components/Chip';
import { AccordChip, NotePill } from '@/components/NotePill';
import { Button, IconButton } from '@/components/Button';
import { RankBadge } from '@/components/PerfumeRow';
import { PerfumeCarousel } from '@/components/Section';
import { ReviewSheet } from '@/components/ReviewSheet';
import { ActionSheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { DetailSkeleton, ErrorView } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import type { Note, PerfumeDetail as PerfumeDetailType } from '@/types/api';

const TIERS: { key: keyof PerfumeDetailType['notes']; label: string; hint: string }[] = [
  { key: 'top', label: 'Top', hint: 'first 15 minutes' },
  { key: 'heart', label: 'Heart', hint: 'the next few hours' },
  { key: 'base', label: 'Base', hint: 'what lingers' },
];

function NoteTier({ label, hint, notes, width }: { label: string; hint: string; notes: Note[]; width: `${number}%` }) {
  const styles = useStyles();
  if (notes.length === 0) return null;
  return (
    <View style={styles.tier}>
      <View style={styles.tierHead}>
        <Text style={styles.tierTitle}>{label}</Text>
        <Text style={styles.tierHint}>{hint}</Text>
      </View>
      <View style={[styles.tierBar, { width }]} />
      <View style={styles.pills}>
        {notes.map((n) => (
          <NotePill key={n.id} label={n.name} family={n.family} />
        ))}
      </View>
    </View>
  );
}

export default function PerfumeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [descExpanded, setDescExpanded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['perfume', id],
    queryFn: () => getPerfume(id),
  });

  function invalidateLists() {
    queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
    queryClient.invalidateQueries({ queryKey: ['feed'] });
    queryClient.invalidateQueries({ queryKey: ['me'] });
    queryClient.invalidateQueries({ queryKey: ['myStats'] });
    queryClient.invalidateQueries({ queryKey: ['user'] });
    queryClient.invalidateQueries({ queryKey: ['perfume', id] });
  }

  const wantMutation = useMutation({
    mutationFn: () => addMyPerfume({ perfume_id: id, status: 'want' }),
    onSuccess: () => {
      invalidateLists();
      haptic.success();
      toast.success('Saved to your want list', { action: { label: 'View', onPress: () => router.navigate('/my-perfumes') } });
    },
    onError: (e) => {
      // 409 = already tried or wanted; that's not a failure worth a red toast.
      if (e instanceof ApiError && e.status === 409) {
        refetch();
        return;
      }
      haptic.error();
      toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => wantMutation.mutate() } });
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => removeMyPerfume(id),
    onSuccess: () => {
      invalidateLists();
      haptic.light();
      toast.show('Removed from your list');
    },
    onError: (e) => toast.error(errorMessage(e), { action: { label: 'Retry', onPress: () => removeMutation.mutate() } }),
  });

  async function share() {
    if (!data) return;
    haptic.light();
    const message = shareText(data);
    try {
      if (Platform.OS === 'web') {
        const nav = (globalThis as unknown as { navigator?: { share?: (d: { text: string; title: string }) => Promise<void>; clipboard?: { writeText: (s: string) => Promise<void> } } }).navigator;
        if (nav?.share) await nav.share({ title: data.name, text: message });
        else if (nav?.clipboard) {
          await nav.clipboard.writeText(message);
          toast.show('Copied to clipboard');
        }
        return;
      }
      await Share.share({ message, title: data.name });
    } catch {
      // user dismissed the share sheet
    }
  }

  function rankIt() {
    if (!data) return;
    haptic.tap();
    router.push({
      pathname: '/rank',
      // Want → tried upgrades in place on the API; only an existing rank must be removed first.
      params: { perfumeId: data.id, perfumeName: data.name, replace: data.me?.status === 'tried' ? '1' : '0' },
    });
  }

  if (isPending) {
    return (
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="chevron-back" tone="card" onPress={() => router.back()} accessibilityLabel="Back" />
        </View>
        <DetailSkeleton />
      </View>
    );
  }
  if (isError) {
    return (
      <View style={styles.screen}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <IconButton icon="chevron-back" tone="card" onPress={() => router.back()} accessibilityLabel="Back" />
        </View>
        <ErrorView error={error} onRetry={refetch} />
      </View>
    );
  }

  const me = data.me;
  const totalNotes = TIERS.reduce((n, tier) => n + data.notes[tier.key].length, 0);
  const tried = data.stats.tried_count;
  const want = data.stats.want_count;
  const descLong = (data.description?.length ?? 0) > 220;
  const barHeight = 54 + 16 + Math.max(insets.bottom, 12);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: barHeight + 24 }]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.colors.amber} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBarInline}>
          <IconButton icon="chevron-back" tone="card" onPress={() => router.back()} accessibilityLabel="Back" />
          <IconButton icon="share-outline" tone="card" onPress={share} accessibilityLabel="Share this perfume" />
        </View>

        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <PerfumeImage perfume={data} size={170} height={210} style={styles.heroImage} />
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.name} accessibilityRole="header">
            {data.name}
          </Text>
          <Pressable
            onPress={() => router.push(`/house/${data.house.slug}`)}
            hitSlop={8}
            accessibilityRole="link"
            accessibilityLabel={`See all perfumes by ${data.house.name}`}
            style={({ pressed }) => [styles.houseLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.house}>{data.house.name}</Text>
            <Icon name="chevron-forward" size={14} color={t.colors.amber} />
          </Pressable>
          <View style={styles.metaChips}>
            {data.year ? <Chip label={String(data.year)} icon="calendar-outline" size="sm" /> : null}
            {data.concentration ? <Chip label={data.concentration} icon="water-outline" size="sm" /> : null}
            {data.gender ? <Chip label={capitalize(data.gender)} size="sm" /> : null}
          </View>
          {data.rating != null ? (
            <View style={styles.ratingRow}>
              <RatingPill rating={data.rating} />
              <Text style={styles.ratingHint}>
                {data.rating_count ? `${formatCount(data.rating_count)} community ${data.rating_count === 1 ? 'rating' : 'ratings'}` : 'community rating'}
              </Text>
            </View>
          ) : null}
        </View>

        {data.accords.length > 0 ? (
          <View style={styles.accords}>
            {data.accords.map((a) => (
              <AccordChip key={a} accord={a} />
            ))}
          </View>
        ) : null}

        {data.description ? (
          <View style={styles.description}>
            <Text style={styles.descriptionText} numberOfLines={descExpanded || !descLong ? undefined : 4}>
              {data.description}
            </Text>
            {descLong ? (
              <Pressable onPress={() => setDescExpanded((v) => !v)} hitSlop={8} accessibilityRole="button" style={styles.readMore}>
                <Text style={styles.readMoreText}>{descExpanded ? 'Show less' : 'Read more'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {me?.status === 'tried' ? (
          <View style={styles.takeCard}>
            <View style={styles.takeHead}>
              <Text style={styles.takeTitle}>Your take</Text>
              <Pressable onPress={() => setReviewOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={me.review ? 'Edit review' : 'Add review'} style={styles.takeEdit}>
                <Icon name="create-outline" size={16} color={t.colors.amber} />
                <Text style={styles.takeEditText}>{me.review ? 'Edit' : 'Add review'}</Text>
              </Pressable>
            </View>
            <View style={styles.takeRow}>
              {me.rank_position != null ? (
                <View style={styles.takeStat}>
                  <RankBadge rank={me.rank_position} size={36} />
                  <Text style={styles.takeStatLabel}>in your list</Text>
                </View>
              ) : null}
              {me.score != null ? (
                <View style={styles.takeStat}>
                  <ScorePill score={me.score} size="lg" />
                  <Text style={styles.takeStatLabel}>your score</Text>
                </View>
              ) : null}
            </View>
            {me.review ? (
              <Text style={styles.review}>“{me.review}”</Text>
            ) : (
              <Text style={styles.reviewEmpty}>No review yet. A line or two helps your followers.</Text>
            )}
          </View>
        ) : me?.status === 'want' ? (
          <View style={styles.wantCard}>
            <Icon name="bookmark" size={20} color={t.colors.amber} />
            <View style={styles.flex}>
              <Text style={styles.wantTitle}>On your want list</Text>
              <Text style={styles.wantHint}>Smelled it? Rank it to move it to your list.</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.statsCard}>
          <Meniscus score={data.stats.avg_score} size={72} />
          <View style={styles.statsText}>
            <Text style={styles.statsTitle}>{data.stats.avg_score == null ? 'No community score yet' : 'Community score'}</Text>
            <Text style={styles.statsHint}>
              {tried === 0 && want === 0
                ? 'Be the first to rank it.'
                : [tried ? `${plural(tried, 'person has', 'people have')} ranked it` : null, want ? `${want} want to try it` : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Notes</Text>
            {totalNotes > 0 ? <Text style={styles.sectionMeta}>{plural(totalNotes, 'note')}</Text> : null}
          </View>
          {totalNotes === 0 ? (
            <Text style={styles.sectionEmpty}>No notes listed yet.</Text>
          ) : (
            <View style={styles.pyramid}>
              {TIERS.map((tier, i) => (
                <NoteTier key={tier.key} label={tier.label} hint={tier.hint} notes={data.notes[tier.key]} width={(['40%', '70%', '100%'] as const)[i]!} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.bleed}>
          <PerfumeCarousel title="Similar" subtitle="Shared accords and notes" perfumes={data.similar} />
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {me?.status === 'tried' ? (
          <>
            <Button label={me.review ? 'Edit review' : 'Add review'} icon="create-outline" onPress={() => setReviewOpen(true)} style={styles.flex} />
            <Button label="Re-rank" icon="repeat-outline" variant="secondary" onPress={rankIt} />
            <IconButton icon="trash-outline" size={54} tone="card" onPress={() => setRemoveOpen(true)} accessibilityLabel="Remove from my list" />
          </>
        ) : me?.status === 'want' ? (
          <>
            <Button label="Rank it" icon="podium-outline" onPress={rankIt} style={styles.flex} />
            <Button label="Remove" icon="bookmark" variant="secondary" loading={removeMutation.isPending} onPress={() => setRemoveOpen(true)} />
          </>
        ) : (
          <>
            <Button label="Rank it" icon="podium-outline" onPress={rankIt} style={styles.flex} />
            <Button
              label={wantMutation.isPending ? 'Saving' : 'Want'}
              icon="bookmark-outline"
              variant="secondary"
              loading={wantMutation.isPending}
              onPress={() => {
                haptic.tap();
                wantMutation.mutate();
              }}
              style={styles.flex}
            />
          </>
        )}
      </View>

      <ReviewSheet visible={reviewOpen} onClose={() => setReviewOpen(false)} perfume={data} initial={me?.review} />
      <ActionSheet
        visible={removeOpen}
        onClose={() => setRemoveOpen(false)}
        title={me?.status === 'tried' ? 'Remove from your list?' : 'Remove from wants?'}
        subtitle={me?.status === 'tried' ? 'Its rank and review are deleted. Your comparisons stay.' : undefined}
        actions={[{ label: 'Remove', icon: 'trash-outline', destructive: true, onPress: () => removeMutation.mutate() }]}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.paper,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: t.spacing.gutter,
  },
  topBar: {
    paddingHorizontal: t.spacing.gutter,
    flexDirection: 'row',
  },
  topBarInline: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hero: {
    alignItems: 'center',
    marginTop: 8,
  },
  heroImage: {
    borderRadius: t.radius.l,
  },
  bleed: {
    marginHorizontal: -t.spacing.gutter,
  },
  heroGlow: {
    position: 'absolute',
    top: 0,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: t.colors.amberSoft,
    opacity: t.isDark ? 0.7 : 0.5,
  },
  titleBlock: {
    alignItems: 'center',
    marginTop: 18,
    gap: 6,
  },
  name: {
    fontFamily: t.fonts.serifBold,
    fontSize: 30,
    lineHeight: 36,
    color: t.colors.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
    paddingHorizontal: 12,
  },
  houseLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  house: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    color: t.colors.amber,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  ratingHint: {
    fontSize: 13,
    color: t.colors.muted,
  },
  accords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  description: {
    marginTop: 20,
  },
  descriptionText: {
    ...t.type.serifBody,
    color: t.colors.ink2,
  },
  readMore: {
    alignSelf: 'flex-start',
    minHeight: 36,
    justifyContent: 'center',
  },
  readMoreText: {
    fontFamily: t.fonts.serif,
    fontSize: 14,
    color: t.colors.amber,
  },
  takeCard: {
    marginTop: 24,
    backgroundColor: t.colors.card,
    borderWidth: 1.5,
    borderColor: t.colors.amber,
    borderRadius: t.radius.l,
    padding: 16,
    gap: 12,
    ...t.shadow.card,
  },
  takeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  takeTitle: {
    ...t.type.h3,
    color: t.colors.ink,
  },
  takeEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
  },
  takeEditText: {
    fontFamily: t.fonts.serif,
    fontSize: 14,
    color: t.colors.amber,
  },
  takeRow: {
    flexDirection: 'row',
    gap: 24,
  },
  takeStat: {
    alignItems: 'center',
    gap: 6,
  },
  takeStatLabel: {
    fontSize: 12,
    color: t.colors.muted,
  },
  review: {
    ...t.type.serifBody,
    fontStyle: 'italic',
    color: t.colors.ink2,
  },
  reviewEmpty: {
    fontSize: 14,
    color: t.colors.muted,
  },
  wantCard: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: t.colors.amberTint,
    borderRadius: t.radius.l,
    padding: 16,
  },
  wantTitle: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    color: t.colors.ink,
  },
  wantHint: {
    marginTop: 2,
    fontSize: 13,
    color: t.colors.muted,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginTop: 16,
    backgroundColor: t.colors.card,
    borderWidth: 1,
    borderColor: t.colors.hairline,
    borderRadius: t.radius.l,
    padding: 16,
    ...t.shadow.card,
  },
  statsText: {
    flex: 1,
  },
  statsTitle: {
    fontFamily: t.fonts.serif,
    fontSize: 17,
    color: t.colors.ink,
  },
  statsHint: {
    marginTop: 4,
    fontSize: 14,
    color: t.colors.muted,
    lineHeight: 20,
  },
  section: {
    marginTop: 32,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  sectionMeta: {
    fontSize: 12,
    color: t.colors.muted,
  },
  sectionEmpty: {
    fontSize: 14,
    color: t.colors.muted,
  },
  pyramid: {
    gap: 18,
  },
  tier: {
    gap: 8,
  },
  tierHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  tierTitle: {
    ...t.type.eyebrow,
    color: t.colors.ink2,
  },
  tierHint: {
    fontSize: 12,
    color: t.colors.muted,
  },
  tierBar: {
    height: 3,
    borderRadius: 2,
    backgroundColor: t.colors.amberSoft,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: t.spacing.gutter,
    paddingTop: 12,
    backgroundColor: t.colors.paper,
    borderTopWidth: 1,
    borderTopColor: t.colors.hairline,
  },
}));
