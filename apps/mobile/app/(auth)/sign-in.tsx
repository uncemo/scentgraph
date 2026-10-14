import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { signInWithGoogle } from '@/lib/oauth';
import { AuthScreen, Field, FormError, GoogleButton, OrDivider, PrimaryButton } from '@/components/AuthForm';
import { colors, fonts } from '@/constants/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (authError) setError(authError.message);
    // On success the auth gate in the root layout redirects to the tabs.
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
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to keep ranking."
      footer={
        <Link href="/sign-up" asChild>
          <Pressable hitSlop={8}>
            <Text style={styles.switchText}>
              New here? <Text style={styles.switchAccent}>Create an account</Text>
            </Text>
          </Pressable>
        </Link>
      }
    >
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
        placeholder="Password"
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
      />
      <FormError message={error} />
      <PrimaryButton label="Sign in" onPress={handleSignIn} loading={busy} disabled={!email || !password || googleBusy} />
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
