import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, errorMessage, getMe, getMyStats, getUser, updateMe } from '@/lib/api';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { supabase } from '@/lib/supabase';
import { makeStyles, useTheme } from '@/lib/theme';
import { haptic } from '@/lib/haptics';
import { ProfileView } from '@/components/ProfileView';
import { ErrorView, ProfileSkeleton } from '@/components/StateViews';
import { Field, FormError } from '@/components/AuthForm';
import { Button, IconButton } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Icon, IconName } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { useToast } from '@/components/Toast';

export default function ProfileTab() {
  const t = useTheme();
  const styles = useStyles();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const username = me.data?.username;

  const full = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username!),
    enabled: !!username,
  });
  const stats = useQuery({ queryKey: ['myStats'], queryFn: getMyStats, enabled: !!username });

  const saveMutation = useMutation({
    mutationFn: (body: { username?: string; display_name: string; bio: string; avatar_url: string }) => updateMe(body),
    onSuccess: (updated) => {
      haptic.success();
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['user', username] });
      queryClient.invalidateQueries({ queryKey: ['user', updated.username] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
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
    // Drop cached ['me'] etc. so the next account (possibly a fresh OAuth user) isn't shown
    // this one's profile for the 30s staleTime.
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

  if (me.isPending || (full.isPending && !full.isError)) return <ProfileSkeleton />;
  if (me.isError) return <ErrorView error={me.error} onRetry={me.refetch} />;
  if (full.isError) return <ErrorView error={full.error} onRetry={full.refetch} />;

  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View style={styles.screen}>
      <ProfileView
        profile={full.data}
        self
        stats={stats.data}
        statsLoading={stats.isPending}
        refreshing={full.isRefetching}
        onRefresh={() => {
          me.refetch();
          full.refetch();
          stats.refetch();
        }}
        topBar={
          <>
            <View />
            <IconButton icon="settings-outline" tone="card" onPress={() => setSettingsOpen(true)} accessibilityLabel="Settings" />
          </>
        }
        actions={
          <View style={styles.actionRow}>
            <Button label="Edit profile" variant="secondary" size="md" icon="create-outline" onPress={openEdit} style={styles.editBtn} />
          </View>
        }
      />

      <Sheet
        visible={editing}
        onClose={() => setEditing(false)}
        title="Edit profile"
        tall
        footer={<Button label="Save changes" onPress={submitEdit} loading={saveMutation.isPending} />}
      >
        <View style={styles.avatarPreview}>
          <Avatar username={editUsername || username || '?'} uri={avatarUrl.trim() || null} size={72} ring />
        </View>
        <View style={styles.form}>
          <Field
            label="Username"
            icon="at-outline"
            placeholder="Username"
            autoCapitalize="none"
            autoCorrect={false}
            value={editUsername}
            onChangeText={setEditUsername}
            hint="3–20 characters: lowercase letters, numbers, underscores."
          />
          <Field label="Display name" icon="person-outline" placeholder="Display name" value={displayName} onChangeText={setDisplayName} maxLength={60} />
          <Field
            label="Bio"
            icon="document-text-outline"
            placeholder="A line or two about your taste"
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={3}
            maxLength={200}
            showCount
          />
          <Field
            label="Avatar URL"
            icon="image-outline"
            placeholder="https://…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={avatarUrl}
            onChangeText={setAvatarUrl}
            hint="Link to a square image. Leave empty for your initial."
          />
          <FormError message={formError} />
        </View>
      </Sheet>

      <Sheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings">
        <SettingsRow icon="contrast-outline" title="Appearance" detail={`Follows your system setting (${t.isDark ? 'dark' : 'light'} now)`} />
        <SettingsRow icon="person-outline" title="Account" detail={`Signed in as @${username}`} />
        <SettingsRow icon="information-circle-outline" title="Version" detail={`ScentGraph ${version}`} />
        <SettingsRow
          icon="library-outline"
          title="Catalogue data"
          detail="Perfume names, notes and images come from licensed retailer feeds and public sources; community ratings are aggregated. Rankings and comparisons are yours."
        />
        <View style={styles.signOut}>
          <Button label="Sign out" icon="log-out-outline" variant="danger" loading={signingOut} onPress={signOut} />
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
        <Icon name={icon} size={18} color={t.colors.amber} />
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
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBtn: {
    flex: 1,
    maxWidth: 260,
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
    backgroundColor: t.colors.amberTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsTitle: {
    fontFamily: t.fonts.serif,
    fontSize: 16,
    color: t.colors.ink,
  },
  settingsDetail: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: t.colors.muted,
  },
  signOut: {
    marginTop: 20,
    marginBottom: 8,
  },
}));
