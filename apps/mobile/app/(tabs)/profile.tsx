import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMe, getUser, updateMe } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/constants/theme';
import { ProfileView } from '@/components/ProfileView';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { Field, FormError, PrimaryButton } from '@/components/AuthForm';
import { useToast } from '@/components/Toast';

export default function ProfileTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');

  const me = useQuery({ queryKey: ['me'], queryFn: getMe });
  const username = me.data?.username;

  const full = useQuery({
    queryKey: ['user', username],
    queryFn: () => getUser(username!),
    enabled: !!username,
  });

  const saveMutation = useMutation({
    mutationFn: () => updateMe({ display_name: displayName, bio }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['user', username] });
      setEditing(false);
      toast.success('Profile updated');
    },
  });

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(`Could not sign out: ${error.message}`);
  }

  if (me.isPending || full.isPending) return <LoadingView />;
  if (me.isError) return <ErrorView message={me.error.message} onRetry={me.refetch} />;
  if (full.isError) return <ErrorView message={full.error.message} onRetry={full.refetch} />;

  function openEdit() {
    setDisplayName(full.data?.display_name ?? '');
    setBio(full.data?.bio ?? '');
    setEditing(true);
  }

  return (
    <View style={styles.screen}>
      <ProfileView
        profile={full.data}
        refreshing={full.isRefetching}
        onRefresh={() => {
          me.refetch();
          full.refetch();
        }}
        actions={
          <View style={styles.actionRow}>
            <Pressable style={styles.editBtn} onPress={openEdit}>
              <Text style={styles.editBtnText}>Edit profile</Text>
            </Pressable>
            <Pressable style={styles.signOutBtn} onPress={signOut}>
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        }
      />

      <Modal visible={editing} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setEditing(false)}>
        <View style={styles.modal}>
          <Text style={styles.modalTitle}>Edit profile</Text>
          <Field placeholder="Display name" value={displayName} onChangeText={setDisplayName} />
          <Field
            placeholder="Bio"
            value={bio}
            onChangeText={setBio}
            multiline
            numberOfLines={3}
            style={styles.bioInput}
          />
          <FormError message={saveMutation.error?.message ?? null} />
          <PrimaryButton
            label={saveMutation.isPending ? 'Saving…' : 'Save'}
            onPress={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
          />
          <Pressable style={styles.cancel} onPress={() => setEditing(false)}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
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
    gap: 12,
    justifyContent: 'center',
  },
  editBtn: {
    borderWidth: 1.5,
    borderColor: colors.amber,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  editBtnText: {
    fontFamily: fonts.serif,
    color: colors.amber,
    fontSize: 14,
  },
  signOutBtn: {
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  signOutText: {
    color: colors.muted,
    fontSize: 14,
  },
  modal: {
    flex: 1,
    backgroundColor: colors.paper,
    padding: 28,
    paddingTop: 48,
    gap: 14,
  },
  modalTitle: {
    fontFamily: fonts.serifBold,
    fontSize: 26,
    color: colors.ink,
    marginBottom: 8,
  },
  bioInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  cancel: {
    alignItems: 'center',
    marginTop: 8,
  },
  cancelText: {
    color: colors.muted,
    fontSize: 15,
  },
});
