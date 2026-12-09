// Placeholder — mobile-screens-a replaces this with the Leaderboard (Friends · Everyone).
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';

export default function LeaderboardScreen() {
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.paper }}>
      <Header title="Leaderboard" />
      <EmptyState icon="trophy-outline" title="Who has tried the most?" body="Rank perfumes to climb the board. Follow people to see a friends-only board." actionLabel="Find people" onAction={() => router.push('/users')} />
    </View>
  );
}
