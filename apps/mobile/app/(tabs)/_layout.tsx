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
        tabBarActiveTintColor: t.colors.amber,
        tabBarInactiveTintColor: t.colors.muted,
        tabBarStyle: {
          backgroundColor: t.colors.paper,
          borderTopColor: t.colors.hairline,
          ...(Platform.OS === 'web' ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
      screenListeners={{ tabPress: () => haptic.select() }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: tabIcon('compass', 'compass-outline') }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed', tabBarIcon: tabIcon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen name="my-perfumes" options={{ title: 'My Perfumes', tabBarIcon: tabIcon('podium', 'podium-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}
