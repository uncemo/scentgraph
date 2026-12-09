// Profile tab (me): Beli profile layout + "…" header action → Edit profile / Settings / Sign out.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, errorMessage, getLeaderboard, getMe, getMyPerfumes, getMyStats, getUser, updateMe } from '@/lib/api';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { supabase } from '@/lib/supabase';
import { makeStyles, useTheme } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { Header, HeaderButton } from '@/components/Header';
import { ProfilePage } from '@/components/profile/ProfilePage';
import { ErrorView, ProfileSkeleton } from '@/components/StateViews';
import { Field, FormError } from '@/components/AuthForm';
import { PillButton } from '@/components/PillButton';
import { ActionSheet, Sheet } from '@/components/Sheet';
import { ReviewSheet } from '@/components/ReviewSheet';
import { Icon, IconName } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { useToast } from '@/components/Toast';
import { usePerfumeActions } from '@/components/lists/usePerfumeActions';
import type { UserPerfume } from '@/types/api';

export default function ProfileTab() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { rank } = usePerfumeActions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [rowActions, setRowActions] = useState<UserPerfume | null>(null);
  const [reviewFor, setReviewFor] = useState<UserPerfume | null>(null);

  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const username = me.data?.username;
  const full = useQuery({ queryKey: ['user', username], queryFn: () => getUser(username!), enabled: !!username });
  const stats = useQuery({ queryKey: ['myStats'], queryFn: getMyStats, enabled: !!username });
  const ranked = useQuery({ queryKey: ['myPerfumes', 'tried'], queryFn: () => getMyPerfumes('tried'), enabled: !!username });
  const board = useQuery({ queryKey: ['leaderboard', 'everyone'], queryFn: () => getLeaderboard('everyone'), enabled: !!username, staleTime: 60_000 });

  const saveMutation = useMutation({
    mutationFn: (body: { username?: string; display_name: string; bio: string; avatar_url: string }) => updateMe(body),
    onSuccess: (updated) => {
      haptic.success();
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      queryClient.invalidateQueries({ queryKey: ['user', updated.username] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      setEditing(false);
      toast.success('Profile updated');
    },
    onError: (err) => {
      haptic.error();
      setFormError(err instanceof ApiError && err.status === 409 ? 'That username is taken.' : errorMessage(err));
    },
  });

  function submitEdit() {
    setFormError(null);
    const clean = normalizeUsername(editUsername);
    const body: { username?: string; display_name: string; bio: string; avatar_url: string } = {
      display_name: displayName.trim(),
      bio: bio.trim(),
      avatar_url: avatarUrl.trim(),
    };
    if (body.avatar_url && !/^https?:\/\//i.test(body.avatar_url)) {
      setFormError('Avatar URL must start with http:// or https://');
      return;
    }
    if (clean !== username) {
      const problem = usernameProblem(clean);
      if (problem) {
        setFormError(problem);
        return;
      }
      body.username = clean;
    }
    saveMutation.mutate(body);
  }

  async function signOut() {
    setSigningOut(true);
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) {
      toast.error(`Could not sign out: ${error.message}`);
      return;
    }
    setSettingsOpen(false);
    // Drop cached ['me'] etc. so the next account isn't shown this one's profile for the staleTime.
    queryClient.clear();
  }

  function openEdit() {
    setEditUsername(username ?? '');
    setDisplayName(full.data?.display_name ?? '');
    setBio(full.data?.bio ?? '');
    setAvatarUrl(full.data?.avatar_url ?? '');
    setFormError(null);
    setEditing(true);
  }

  const header = <Header title="Profile" right={<HeaderButton icon="ellipsis-horizontal" accessibilityLabel="More" onPress={() => setMenuOpen(true)} />} />;

  // `full` is disabled (and therefore "pending") until /me resolves, so check /me's error first.
  if (me.isError || full.isError) {
    const q = me.isError ? me : full;
    return (
      <View style={styles.screen}>
        {header}
        <ErrorView error={q.error} onRetry={q.refetch} />
      </View>
    );
  }
  if (me.isPending || full.isPending) {
    return (
      <View style={styles.screen}>
        {header}
        <ProfileSkeleton />
      </View>
    );
  }

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View style={styles.screen}>
      {header}
      <ProfilePage
        profile={full.data}
        self
        ranked={ranked.data ?? full.data.top}
        rankedLoading={ranked.isPending}
        rankedError={ranked.isError ? ranked.error : undefined}
        onRetryRanked={ranked.refetch}
        stats={stats.data}
        statsLoading={stats.isPending}
        leaderboardRank={board.data?.me?.rank ?? null}
        refreshing={full.isRefetching}
        onRefresh={() => {
          me.refetch();
          full.refetch();
          stats.refetch();
          ranked.refetch();
          board.refetch();
        }}
        actions={<PillButton label="Edit profile" variant="outlined" size="sm" icon="create-outline" onPress={openEdit} />}
        onLongPressRow={(row) => {
          haptic.light();
          setRowActions(row);
        }}
      />

      <ActionSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={full.data.display_name || `@${full.data.username}`}
        subtitle={`@${full.data.username}`}
        actions={[
          { label: 'Edit profile', icon: 'create-outline', onPress: openEdit },
          { label: 'My lists', icon: 'list-outline', onPress: () => router.navigate('/lists') },
          { label: 'Settings', icon: 'settings-outline', onPress: () => setSettingsOpen(true) },
          { label: 'Sign out', icon: 'log-out-outline', destructive: true, onPress: signOut },
        ]}
      />

      <ActionSheet
        visible={!!rowActions}
        onClose={() => setRowActions(null)}
        title={rowActions?.perfume.name}
        subtitle={rowActions?.perfume.house.name}
        actions={
          rowActions
            ? [
                { label: 'Change how it was', icon: 'swap-horizontal-outline', onPress: () => rank(rowActions.perfume) },
                { label: rowActions.review ? 'Edit notes' : 'Add notes', icon: 'create-outline', onPress: () => setReviewFor(rowActions) },
                { label: 'Open in My lists', icon: 'list-outline', onPress: () => router.navigate('/lists?tab=tried') },
              ]
            : []
        }
      />
      <ReviewSheet visible={!!reviewFor} onClose={() => setReviewFor(null)} perfume={reviewFor?.perfume ?? null} initial={reviewFor?.review} />

      <Sheet visible={editing} onClose={() => setEditing(false)} title="Edit profile" tall footer={<PillButton label="Save changes" fullWidth size="lg" onPress={submitEdit} loading={saveMutation.isPending} />}>
        <View style={styles.avatarPreview}>
          <Avatar username={editUsername || username || '?'} name={displayName.trim() || null} uri={avatarUrl.trim() || null} size={72} ring />
        </View>
        <View style={styles.form}>
          <Field label="Username" icon="at-outline" placeholder="Username" autoCapitalize="none" autoCorrect={false} value={editUsername} onChangeText={setEditUsername} hint="3–20 characters: lowercase letters, numbers, underscores." />
          <Field label="Display name" icon="person-outline" placeholder="Display name" value={displayName} onChangeText={setDisplayName} maxLength={60} />
          <Field label="Bio" icon="document-text-outline" placeholder="A line or two about your taste" value={bio} onChangeText={setBio} multiline numberOfLines={3} maxLength={200} showCount />
          <Field label="Avatar URL" icon="image-outline" placeholder="https://…" autoCapitalize="none" autoCorrect={false} keyboardType="url" value={avatarUrl} onChangeText={setAvatarUrl} hint="Link to a square image. Leave empty for your initial." />
          <FormError message={formError} />
        </View>
      </Sheet>

      <Sheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings">
        <SettingsRow icon="contrast-outline" title="Appearance" detail={`Follows your system setting (${t.isDark ? 'dark' : 'light'} now)`} />
        <SettingsRow icon="person-outline" title="Account" detail={`Signed in as @${username}`} />
        <SettingsRow icon="information-circle-outline" title="Version" detail={`ScentGraph ${version}`} />
        <SettingsRow icon="library-outline" title="Catalogue data" detail="Perfume facts (names, houses, years, notes, accords, community ratings) are compiled from public sources, including the Decant project's open dataset. No third-party descriptions or photos are redistributed; the bottles are our own illustrations. Rankings and comparisons are yours. Report a data issue: github.com/uncemo/scentgraph/issues" />
        <View style={styles.signOut}>
          <PillButton label="Sign out" icon="log-out-outline" variant="danger" fullWidth size="lg" loading={signingOut} onPress={signOut} />
        </View>
      </Sheet>
    </View>
  );
}

function SettingsRow({ icon, title, detail, onPress }: { icon: IconName; title: string; detail?: string; onPress?: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={styles.settingsRow}>
      <View style={styles.settingsIcon}>
        <Icon name={icon} size={18} color={t.colors.accent} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.settingsTitle}>{title}</Text>
        {detail ? <Text style={styles.settingsDetail}>{detail}</Text> : null}
      </View>
      {onPress ? <Icon name="chevron-forward" size={18} color={t.colors.hairlineStrong} /> : null}
    </Pressable>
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
  avatarPreview: {
    alignItems: 'center',
    marginBottom: 16,
  },
  form: {
    gap: 14,
    paddingBottom: 16,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.hairline,
  },
  settingsIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: t.colors.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsTitle: {
    ...t.type.bodyStrong,
    color: t.colors.ink,
  },
  settingsDetail: {
    marginTop: 2,
    ...t.type.meta,
    color: t.colors.muted,
  },
  signOut: {
    marginTop: 20,
    marginBottom: 8,
  },
}));
