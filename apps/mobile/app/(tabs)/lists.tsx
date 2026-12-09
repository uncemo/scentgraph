// Placeholder — mobile-screens-a replaces this with the Lists screen (MY LISTS: Tried · Want to try · Recs).
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';

export default function ListsScreen() {
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.paper }}>
      <Header title="My lists" />
      <EmptyState icon="list-outline" title="Your lists live here" body="Perfumes you've tried, want to try, and recommendations for you." actionLabel="Rank your first perfume" onAction={() => router.navigate('/search')} />
    </View>
  );
}
