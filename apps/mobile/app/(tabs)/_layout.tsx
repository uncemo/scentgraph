// Five tabs (Beli): Feed · Lists · Search · Leaderboard · Profile. White bar, teal active tint,
// hairline top, Ionicons outline icons with filled variants when active.
import { Tabs } from 'expo-router';
import { Platform, type ColorValue } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Icon, IconName } from '@/components/Icon';
import { haptic } from '@/lib/haptics';

function tabIcon(active: IconName, inactive: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => <Icon name={focused ? active : inactive} size={24} color={color} />;
}

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.colors.paper },
        tabBarActiveTintColor: t.colors.accent,
        tabBarInactiveTintColor: t.colors.muted,
        tabBarStyle: {
          backgroundColor: t.colors.paper,
          borderTopWidth: 1,
          borderTopColor: t.colors.hairline,
          elevation: 0,
          shadowOpacity: 0,
          ...(Platform.OS === 'web' ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
      screenListeners={{ tabPress: () => haptic.select() }}
    >
      <Tabs.Screen name="feed" options={{ title: 'Feed', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen name="lists" options={{ title: 'Lists', tabBarIcon: tabIcon('list', 'list-outline') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: tabIcon('search', 'search-outline') }} />
      <Tabs.Screen name="leaderboard" options={{ title: 'Leaderboard', tabBarIcon: tabIcon('trophy', 'trophy-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }} />
      {/* Routable but not in the bar: "/" redirects to Feed; the v2 My Perfumes screen stays reachable until Lists replaces it. */}
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="my-perfumes" options={{ href: null }} />
    </Tabs>
  );
}
