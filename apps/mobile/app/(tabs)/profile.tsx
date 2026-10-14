import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, getMe, getUser, updateMe } from '@/lib/api';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/constants/theme';
import { ProfileView } from '@/components/ProfileView';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { Field, FormError } from '@/components/AuthForm';
import { Button, IconButton } from '@/components/Button';
import { useToast } from '@/components/Toast';

export default function ProfileTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const username = me.data?.username;

  const full = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username!),
    enabled: !!username,
  });

  const saveMutation = useMutation({
    mutationFn: (body: { username?: string; display_name: string; bio: string }) => updateMe(body),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['user', username] });
      queryClient.invalidateQueries({ queryKey: ['user', updated.username] });
      setEditing(false);
      toast.success('Profile updated');
    },
    onError: (err) => {
      setFormError(err instanceof ApiError && err.status === 409 ? 'That username is taken.' : err.message);
    },
  });

  function submitEdit() {
    setFormError(null);
    const clean = normalizeUsername(editUsername);
    const body: { username?: string; display_name: string; bio: string } = { display_name: displayName.trim(), bio: bio.trim() };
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
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error(`Could not sign out: ${error.message}`);
      return;
    }
    // Drop cached ['me'] etc. so the next account (possibly a fresh OAuth user) isn't shown
    // this one's profile for the 30s staleTime.
    queryClient.clear();
  }

  if (me.isPending || full.isPending) return <LoadingView />;
  if (me.isError) return <ErrorView message={me.error.message} onRetry={me.refetch} />;
  if (full.isError) return <ErrorView message={full.error.message} onRetry={full.refetch} />;

  function openEdit() {
    setEditUsername(username ?? '');
    setDisplayName(full.data?.display_name ?? '');
    setBio(full.data?.bio ?? '');
    setFormError(null);
    setEditing(true);
  }

  return (
    <View style={styles.screen}>
      <ProfileView
        profile={full.data}
        self
        refreshing={full.isRefetching}
        onRefresh={() => {
          me.refetch();
          full.refetch();
        }}
        actions={
          <View style={styles.actionRow}>
            <Button label="Edit profile" variant="secondary" size="md" icon="create-outline" onPress={openEdit} style={styles.editBtn} />
            <IconButton icon="log-out-outline" size={44} tone="card" onPress={signOut} accessibilityLabel="Sign out" />
          </View>
        }
      />

      <Modal visible={editing} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setEditing(false)}>
        <KeyboardAvoidingView style={styles.modal} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Edit profile</Text>
              <Pressable onPress={() => setEditing(false)} hitSlop={10}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
            <Field
              icon="at-outline"
              placeholder="Username"
              autoCapitalize="none"
              autoCorrect={false}
              value={editUsername}
              onChangeText={setEditUsername}
              hint="3–20 characters: lowercase letters, numbers, underscores."
            />
            <Field icon="person-outline" placeholder="Display name" value={displayName} onChangeText={setDisplayName} />
            <Field
              icon="document-text-outline"
              placeholder="Bio"
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={3}
              hint="A line or two about your taste."
            />
            <FormError message={formError} />
            <Button label="Save changes" onPress={submitEdit} loading={saveMutation.isPending} style={styles.save} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBtn: {
    flex: 1,
    maxWidth: 240,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  modalContent: {
    padding: 24,
    paddingTop: 28,
    gap: 12,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: fonts.serifBold,
    fontSize: 26,
    color: colors.ink,
  },
  cancelText: {
    color: colors.muted,
    fontSize: 16,
  },
  save: {
    marginTop: 8,
  },
});
