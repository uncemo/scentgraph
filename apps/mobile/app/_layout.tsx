import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import {
  Fraunces_400Regular,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  useFonts,
} from '@expo-google-fonts/fraunces';
import { colors } from '@/constants/theme';
import { SessionProvider, useSession } from '@/lib/session';
import { getMe } from '@/lib/api';
import { isPlaceholderUsername } from '@/lib/username';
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
  const { session, loading } = useSession();
  const segments = useSegments();
  const router = useRouter();

  // OAuth sign-ups get a placeholder username from the DB trigger; hold them on the
  // picker until they choose one. One /me request per launch, shared with the Profile tab.
  const me = useQuery({ queryKey: ['me'], queryFn: getMe, enabled: !!session });
  const needsUsername = !!session && isPlaceholderUsername(me.data?.username);

  const ready = fontsLoaded && !loading && (!session || me.isFetched);

  useEffect(() => {
    if (!ready) return;
    const inAuthGroup = segments[0] === '(auth)';
    const onPicker = segments[0] === 'choose-username';
    if (!session && !inAuthGroup) {
      router.replace('/sign-in');
    } else if (session && needsUsername && !onPicker) {
      router.replace('/choose-username');
    } else if (session && !needsUsername && (inAuthGroup || onPicker)) {
      router.replace('/');
    }
  }, [ready, session, needsUsername, segments, router]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="choose-username" options={{ gestureEnabled: false }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="perfume/[id]" />
      <Stack.Screen name="user/[username]" />
      <Stack.Screen name="rank" options={{ presentation: 'modal', gestureEnabled: false }} />
    </Stack>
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
        <ToastProvider>
          <StatusBar style="dark" />
          <AuthGate fontsLoaded={fontsLoaded} />
        </ToastProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
