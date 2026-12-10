import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;
function TabIcon({ name, color, size }: { name: IconName; color: unknown; size: number }) {
  return <Ionicons name={name} color={color as string} size={size} />;
}

export default function TabsLayout() {
  const { data } = useStore();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.ink },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: data.eventName, tabBarLabel: 'Dashboard', tabBarIcon: (p) => <TabIcon name="grid" {...p} /> }} />
      <Tabs.Screen name="people" options={{ title: 'People', tabBarIcon: (p) => <TabIcon name="people" {...p} /> }} />
      <Tabs.Screen name="register" options={{ title: 'Register person', tabBarLabel: 'Register', tabBarIcon: (p) => <TabIcon name="person-add" {...p} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: (p) => <TabIcon name="settings" {...p} /> }} />
    </Tabs>
  );
}
