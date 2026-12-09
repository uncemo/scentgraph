// Shown once after an OAuth sign-up: the profile trigger gave the account a placeholder
// username (user_xxxxxxxx), and the root AuthGate keeps routing here until it's replaced.
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, updateMe } from '@/lib/api';
import { useSession } from '@/lib/session';
import { normalizeUsername, suggestUsername, usernameProblem } from '@/lib/username';
import { AuthScreen, Field, FormError } from '@/components/AuthForm';
import { PillButton } from '@/components/PillButton';
import { makeStyles } from '@/lib/theme';
import { haptic } from '@/lib/haptics';

export default function ChooseUsername() {
  const styles = useStyles();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const meta = session?.user.user_metadata ?? {};
  // Apple's "Hide My Email" hands us a random @privaterelay.appleid.com address: no use as a handle.
  const email = session?.user.email?.endsWith('@privaterelay.appleid.com') ? null : session?.user.email;
  const [username, setUsername] = useState(() => suggestUsername([meta.preferred_username, meta.full_name, meta.name, email]));
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (value: string) => updateMe({ username: value }),
    onSuccess: () => {
      haptic.success();
      // The AuthGate watches ['me']; once the username is no longer a placeholder it
      // routes to the tabs.
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (err) => {
      haptic.error();
      setError(err instanceof ApiError && err.status === 409 ? 'That username is taken.' : err.message);
    },
  });

  function submit() {
    setError(null);
    const clean = normalizeUsername(username);
    const problem = usernameProblem(clean);
    if (problem) {
      setError(problem);
      return;
    }
    save.mutate(clean);
  }

  const preview = normalizeUsername(username);

  return (
    <AuthScreen title="Pick a username" subtitle="This is how people find and follow you. You can change it later from your profile.">
      <Field
        icon="at-outline"
        placeholder="Username"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        value={username}
        onChangeText={setUsername}
        onSubmitEditing={submit}
        returnKeyType="done"
        hint="3–20 characters: lowercase letters, numbers, underscores."
      />
      {preview ? (
        <View style={styles.preview}>
          <Text style={styles.previewLabel}>Your profile</Text>
          <Text style={styles.previewHandle}>@{preview}</Text>
        </View>
      ) : null}
      <FormError message={error} />
      <PillButton label="Continue" size="lg" fullWidth onPress={submit} loading={save.isPending} disabled={!username} style={styles.primary} />
    </AuthScreen>
  );
}

const useStyles = makeStyles((t) => ({
  preview: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  previewLabel: {
    fontSize: 13,
    color: t.colors.muted,
  },
  previewHandle: {
    fontWeight: '700',
    fontSize: 16,
    color: t.colors.accent,
  },
  primary: {
    marginTop: 6,
  },
}));
