// Placeholder — mobile-screens-b replaces this with the Search screen (the v2 Explore screen is in
// git history at app/(tabs)/index.tsx before commit "mobile-foundation: five tabs").
import { View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';

export default function SearchScreen() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.paper }}>
      <Header title="Search" />
      <EmptyState icon="search-outline" title="Search a perfume, member, etc" body="Find perfumes by name, house, note or accord." />
    </View>
  );
}
