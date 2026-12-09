import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Fraunces_400Regular, Fraunces_600SemiBold, Fraunces_700Bold, useFonts } from '@expo-google-fonts/fraunces';
import { ThemeProvider, useTheme } from '@/lib/theme';
import { SessionProvider, useSession } from '@/lib/session';
import { getMe } from '@/lib/api';
import { isPlaceholderUsername } from '@/lib/username';
import { getOnboardingSeen, subscribeOnboardingSeen } from '@/lib/storage';
import { ToastProvider } from '@/components/Toast';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function AuthGate({ fontsLoaded }: { fontsLoaded: boolean }) {
  const t = useTheme();
  const { session, loading } = useSession();
  const segments = useSegments();
  const router = useRouter();
  const [onboardingSeen, setOnboardingSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    getOnboardingSeen().then((seen) => {
      if (active) setOnboardingSeen(seen);
    });
    const unsubscribe = subscribeOnboardingSeen(setOnboardingSeen);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // OAuth sign-ups get a placeholder username from the DB trigger; hold them on the
  // picker until they choose one. One /me request per launch, shared with the Profile tab.
  const me = useQuery({ queryKey: ['me'], queryFn: getMe, enabled: !!session });
  const needsUsername = !!session && isPlaceholderUsername(me.data?.username);

  const ready = fontsLoaded && !loading && onboardingSeen !== null && (!session || me.isFetched);

  useEffect(() => {
    if (!ready) return;
    const root = segments[0] as string | undefined;
    const inAuthGroup = root === '(auth)';
    const onPicker = root === 'choose-username';
    const onOnboarding = root === 'onboarding';
    if (!session) {
      if (!onboardingSeen && !onOnboarding) router.replace('/onboarding');
      else if (onboardingSeen && !inAuthGroup && !onOnboarding) router.replace('/sign-in');
    } else if (needsUsername && !onPicker) {
      router.replace('/choose-username');
    } else if (!needsUsername && (inAuthGroup || onPicker || onOnboarding)) {
      router.replace('/');
    }
  }, [ready, session, needsUsername, segments, router, onboardingSeen]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: t.colors.paper }} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: t.colors.paper },
      }}
    >
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="choose-username" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="perfume/[id]" />
      <Stack.Screen name="house/[slug]" />
      <Stack.Screen name="user/[username]/index" />
      <Stack.Screen name="user/[username]/followers" />
      <Stack.Screen name="user/[username]/following" />
      <Stack.Screen name="users" />
      <Stack.Screen name="rank" options={{ presentation: 'modal', gestureEnabled: false }} />
    </Stack>
  );
}

function Themed({ fontsLoaded }: { fontsLoaded: boolean }) {
  const t = useTheme();
  return (
    <ToastProvider>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <AuthGate fontsLoaded={fontsLoaded} />
    </ToastProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_400Regular,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
  });

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider>
          <Themed fontsLoaded={fontsLoaded} />
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
