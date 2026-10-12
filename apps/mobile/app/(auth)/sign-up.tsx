import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signInWithGoogle } from '@/lib/oauth';
import { AuthScreen, Field, FormError, GoogleButton, OrDivider, PrimaryButton } from '@/components/AuthForm';
import { colors } from '@/constants/theme';

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export default function SignUp() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function handleSignUp() {
    setError(null);
    setNotice(null);
    const cleanUsername = username.trim().toLowerCase();
    if (!USERNAME_RE.test(cleanUsername)) {
      setError('Username must be 3–20 characters: lowercase letters, numbers, underscores.');
      return;
    }
    setBusy(true);
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { username: cleanUsername } },
    });
    setBusy(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    if (!data.session) {
      setNotice('Check your email to confirm your account, then sign in.');
    }
    // With email confirmation off, a session exists and the auth gate redirects.
  }

  async function handleGoogle() {
    setError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogle();
    setGoogleBusy(false);
    if (!result.ok && 'error' in result) setError(result.error);
    // Cancelled: stay on the screen silently. Success: the auth gate redirects.
  }

  return (
    <AuthScreen title="Create account" subtitle="Rank what you've smelled. Find what's next.">
      <Field
        placeholder="Username"
        autoCapitalize="none"
        autoCorrect={false}
        value={username}
        onChangeText={setUsername}
      />
      <Field
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
      />
      <Field
        placeholder="Password (min 6 characters)"
        secureTextEntry
        autoComplete="new-password"
        value={password}
        onChangeText={setPassword}
      />
      <FormError message={error} />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <PrimaryButton
        label={busy ? 'Creating…' : 'Create account'}
        onPress={handleSignUp}
        disabled={busy || !email || !password || !username}
      />
      <OrDivider />
      <GoogleButton label={googleBusy ? 'Opening Google…' : 'Continue with Google'} onPress={handleGoogle} disabled={busy || googleBusy} />
      <Link href="/sign-in" asChild>
        <Pressable style={styles.switch}>
          <Text style={styles.switchText}>
            Already have an account? <Text style={styles.switchAccent}>Sign in</Text>
          </Text>
        </Pressable>
      </Link>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  notice: {
    color: colors.amber,
    fontSize: 14,
  },
  switch: {
    marginTop: 20,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 14,
    color: colors.muted,
  },
  switchAccent: {
    color: colors.amber,
  },
});
