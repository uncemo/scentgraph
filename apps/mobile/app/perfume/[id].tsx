// Perfume page (Beli): large image, name, house link, "EDP · 2015 · Unisex", three score rings
// (Your score / Friends / Community), ⊕ Rank + Save buttons, accords, notes pyramid, notes from
// friends, Similar and More from <house> carousels. Share from the header.
import { useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorMessage, getHouse, getMe, getPerfume, removeMyPerfume } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useTheme } from '@/lib/theme';
import { sentimentLabel } from '@/constants/theme';
import { haptic } from '@/lib/haptics';
import { formatCount, perfumeFacts, plural, shareText } from '@/lib/format';
import { Header, HeaderButton } from '@/components/Header';
import { PerfumeImage } from '@/components/PerfumeImage';
import { ScoreRing } from '@/components/ScoreRing';
import { PillButton } from '@/components/PillButton';
import { AccordChip } from '@/components/NotePill';
import { PerfumeCarousel } from '@/components/Section';
import { ReviewSheet } from '@/components/ReviewSheet';
import { ActionSheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { DetailSkeleton, ErrorView } from '@/components/StateViews';
import { useToast } from '@/components/Toast';
import { NotesPyramid, countNotes } from '@/components/perfume/NotesPyramid';
import { FriendsBlock } from '@/components/perfume/FriendsBlock';
import { usePerfumeActions } from '@/components/search/usePerfumeActions';

/** Catalogue rating is 0–5; rings are 0–10. */
function communityScore(rating: number | null, fallback: number | null): number | null {
  if (rating != null) return Math.round(rating * 20) / 10;
  return fallback;
}

export default function PerfumeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { session } = useSession();
  const actions = usePerfumeActions();
  const [descExpanded, setDescExpanded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const { data, isPending, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['perfume', id],
    queryFn: () => getPerfume(id),
  });
  const me = useQuery({ queryKey: ['me'], queryFn: getMe, enabled: !!session });
  const houseSlug = data?.house.slug;
  const moreFromHouse = useQuery({
    queryKey: ['house', houseSlug, 'popular', 'more'],
    queryFn: () => getHouse(houseSlug!, { sort: 'popular', limit: 12 }),
    enabled: !!houseSlug,
    staleTime: 5 * 60_000,
  });

  const removeMutation = useMutation({
    mutationFn: () => removeMyPerfume(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myPerfumes'] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['myStats'] });
      queryClient.invalidateQueries({ queryKey: ['perfume', id] });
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

  if (isPending) {
    return (
      <View style={styles.screen}>
        <Header title=" " onBack />
        <DetailSkeleton />
      </View>
    );
  }
  if (isError) {
    return (
      <View style={styles.screen}>
        <Header title="Perfume" onBack />
        <ErrorView error={error} onRetry={refetch} />
      </View>
    );
  }

  const mine = data.me;
  const ranked = mine?.status === 'tried';
  const wanted = actions.isWanted(data.id) || (mine?.status === 'want' && !actions.signedIn);
  const friends = data.friends ?? null;
  const facts = perfumeFacts(data);
  const community = communityScore(data.rating, data.stats.avg_score);
  const communityCount = data.rating != null ? data.rating_count : data.stats.tried_count;
  const descLong = (data.description?.length ?? 0) > 220;
  const similarFromHouse = (moreFromHouse.data?.perfumes.items ?? []).filter((p) => p.id !== data.id).slice(0, 10);
  const sentiment = mine?.sentiment ?? null;

  return (
    <View style={styles.screen}>
      <Header
        title={data.name}
        onBack
        right={
          <>
            <HeaderButton icon="share-outline" onPress={share} accessibilityLabel="Share this perfume" />
            <HeaderButton icon="ellipsis-horizontal" onPress={() => setMoreOpen(true)} accessibilityLabel="More actions" />
          </>
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.colors.accent} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <PerfumeImage perfume={data} size={200} height={240} tile style={styles.heroImage} />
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
            <Icon name="chevron-forward" size={16} color={t.colors.accent} />
          </Pressable>
          {facts ? <Text style={styles.facts}>{facts}</Text> : null}
        </View>

        <View style={styles.rings}>
          <ScoreRing score={mine?.score ?? null} size="l" label="Your score" />
          <ScoreRing score={friends?.avg_score ?? null} size="l" label="Friends" count={friends?.count} />
          <ScoreRing score={community} size="l" label="Community" count={communityCount} />
        </View>

        {ranked ? (
          <View style={styles.take}>
            <View style={styles.takeText}>
              <Text style={styles.takeTitle}>
                {sentiment ? sentimentLabel[sentiment] : 'Ranked'}
                {mine?.rank_position != null ? <Text style={styles.takeMeta}>{`  ·  #${mine.rank_position} in your list`}</Text> : null}
              </Text>
              {mine?.review ? (
                <Text style={styles.takeReview} numberOfLines={3}>
                  “{mine.review}”
                </Text>
              ) : (
                <Text style={styles.takeHint}>No notes yet. A line or two helps your followers.</Text>
              )}
            </View>
          </View>
        ) : null}

        <View style={styles.buttons}>
          {ranked ? (
            <>
              <PillButton
                label="Change"
                icon="swap-horizontal-outline"
                size="lg"
                style={styles.flex}
                onPress={() => {
                  haptic.tap();
                  router.push({ pathname: '/rank', params: { perfume_id: data.id, name: data.name, change: '1' } });
                }}
                accessibilityLabel="Change how you ranked this perfume"
              />
              <PillButton label={mine?.review ? 'Edit notes' : 'Add notes'} icon="create-outline" variant="outlined" size="lg" style={styles.flex} onPress={() => setReviewOpen(true)} />
            </>
          ) : (
            <>
              <PillButton label="Rank" icon="add-circle-outline" size="lg" style={styles.flex} onPress={() => actions.rank(data)} />
              <PillButton
                label={wanted ? 'Saved' : 'Save'}
                icon={wanted ? 'bookmark' : 'bookmark-outline'}
                variant="outlined"
                size="lg"
                style={[styles.flex, wanted && styles.savedButton]}
                loading={actions.saving}
                onPress={() => actions.toggleSave(data)}
                accessibilityLabel={wanted ? 'Saved to your want list. Tap to remove' : 'Save to your want list'}
              />
            </>
          )}
        </View>

        {data.accords.length > 0 ? (
          <View style={styles.accords}>
            {data.accords.map((a) => (
              <AccordChip key={a} accord={a} onPress={() => router.push({ pathname: '/search', params: { accord: a } })} />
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
                <Text style={styles.link}>{descExpanded ? 'Show less' : 'Read more'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Notes</Text>
            {countNotes(data.notes) > 0 ? <Text style={styles.sectionMeta}>{plural(countNotes(data.notes), 'note')}</Text> : null}
          </View>
          <NotesPyramid notes={data.notes} />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Notes from friends</Text>
            {friends && friends.count > 0 ? <Text style={styles.sectionMeta}>{plural(friends.count, 'friend')}</Text> : null}
          </View>
          <FriendsBlock friends={friends} stats={data.stats} myReview={mine?.review} myScore={mine?.score} myUsername={me.data?.username} myName={me.data?.display_name} />
        </View>

        <View style={styles.bleed}>
          <PerfumeCarousel title="Similar" subtitle="Shared accords and notes" perfumes={data.similar} />
          <PerfumeCarousel
            title={`More from ${data.house.name}`}
            subtitle={moreFromHouse.data?.house.perfume_count != null ? `${formatCount(moreFromHouse.data.house.perfume_count)} perfumes in the catalogue` : undefined}
            perfumes={similarFromHouse}
            loading={moreFromHouse.isPending}
            actionLabel="See all"
            onAction={() => router.push(`/house/${data.house.slug}`)}
          />
        </View>
      </ScrollView>

      <ReviewSheet visible={reviewOpen} onClose={() => setReviewOpen(false)} perfume={data} initial={mine?.review} />
      <ActionSheet
        visible={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={data.name}
        subtitle={data.house.name}
        actions={[
          { label: 'Share', icon: 'share-outline', onPress: share },
          { label: `All perfumes by ${data.house.name}`, icon: 'business-outline', onPress: () => router.push(`/house/${data.house.slug}`) },
          ...(mine?.status
            ? [{ label: mine.status === 'tried' ? 'Remove from my list' : 'Remove from want list', icon: 'trash-outline' as const, destructive: true, onPress: () => setRemoveOpen(true) }]
            : []),
        ]}
      />
      <ActionSheet
        visible={removeOpen}
        onClose={() => setRemoveOpen(false)}
        title={mine?.status === 'tried' ? 'Remove from your list?' : 'Remove from wants?'}
        subtitle={mine?.status === 'tried' ? 'Its rank and notes are deleted. Your comparisons stay.' : undefined}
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
    paddingBottom: 40,
  },
  bleed: {
    marginHorizontal: -t.spacing.gutter,
  },
  hero: {
    alignItems: 'center',
    marginTop: 16,
  },
  heroImage: {
    borderRadius: t.radius.l,
  },
  titleBlock: {
    alignItems: 'center',
    marginTop: 18,
    gap: 4,
  },
  name: {
    ...t.type.h1,
    color: t.colors.ink,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  houseLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 32,
  },
  house: {
    ...t.type.body,
    fontWeight: '600',
    color: t.colors.accent,
  },
  facts: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  rings: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-start',
    marginTop: 22,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: t.colors.hairline,
  },
  take: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    padding: 14,
    borderRadius: t.radius.m,
    backgroundColor: t.colors.accentTint,
  },
  takeText: {
    flex: 1,
    gap: 3,
  },
  takeTitle: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  takeMeta: {
    ...t.type.meta,
    fontWeight: '500',
    color: t.colors.muted,
  },
  takeReview: {
    ...t.type.bodySm,
    color: t.colors.ink2,
  },
  takeHint: {
    ...t.type.meta,
    color: t.colors.muted,
  },
  buttons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  savedButton: {
    backgroundColor: t.colors.accentTint,
  },
  accords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 20,
  },
  description: {
    marginTop: 20,
  },
  descriptionText: {
    ...t.type.body,
    color: t.colors.ink2,
  },
  readMore: {
    alignSelf: 'flex-start',
    minHeight: 36,
    justifyContent: 'center',
  },
  link: {
    ...t.type.bodySm,
    fontWeight: '600',
    color: t.colors.accent,
  },
  section: {
    marginTop: 28,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    ...t.type.h2,
    color: t.colors.ink,
  },
  sectionMeta: {
    ...t.type.caption,
    color: t.colors.muted,
  },
}));
