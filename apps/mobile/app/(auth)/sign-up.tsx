import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signInWithGoogle } from '@/lib/oauth';
import { AuthScreen, Field, FormError, FormNotice, GoogleButton, OrDivider, PrimaryButton } from '@/components/AuthForm';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { colors, fonts } from '@/constants/theme';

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
    const cleanUsername = normalizeUsername(username);
    const problem = usernameProblem(cleanUsername);
    if (problem) {
      setError(problem);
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
  }

  return (
    <AuthScreen
      title="Create account"
      subtitle="Rank what you've smelled. Find what's next."
      footer={
        <Link href="/sign-in" asChild>
          <Pressable hitSlop={8}>
            <Text style={styles.switchText}>
              Already have an account? <Text style={styles.switchAccent}>Sign in</Text>
            </Text>
          </Pressable>
        </Link>
      }
    >
      <Field
        icon="at-outline"
        placeholder="Username"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        value={username}
        onChangeText={setUsername}
        returnKeyType="next"
        hint="3–20 characters: lowercase letters, numbers, underscores."
      />
      <Field
        icon="mail-outline"
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        value={email}
        onChangeText={setEmail}
        returnKeyType="next"
      />
      <Field
        icon="lock-closed-outline"
        placeholder="Password (min 6 characters)"
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={handleSignUp}
      />
      <FormError message={error} />
      <FormNotice message={notice} />
      <PrimaryButton
        label="Create account"
        onPress={handleSignUp}
        loading={busy}
        disabled={!email || !password || !username || googleBusy}
      />
      <OrDivider />
      <GoogleButton label="Continue with Google" onPress={handleGoogle} loading={googleBusy} disabled={busy} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  switchText: {
    fontSize: 15,
    color: colors.muted,
  },
  switchAccent: {
    fontFamily: fonts.serif,
    color: colors.amber,
  },
});
