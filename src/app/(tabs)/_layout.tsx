import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Image, View } from 'react-native';
import { SyncLight } from '@/components/SyncStatus';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, logos, navHeader } from '@/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;
function TabIcon({ name, color, size }: { name: IconName; color: unknown; size: number }) {
  return <Ionicons name={name} color={color as string} size={Math.min(size, 24)} />;
}
function HeaderRight() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <SyncLight />
      <GamesLogo />
    </View>
  );
}
function GamesLogo() {
  return (
    <Image
      source={logos.games}
      style={{ width: 40, height: 35, marginRight: 14 }}
      resizeMode="contain"
      accessibilityLabel="The Mini PEV Games"
    />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        ...navHeader,
        headerStyle: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: 'rgba(255,59,48,0.25)' },
        headerTitleAlign: 'left',
        headerRight: HeaderRight,
        tabBarActiveTintColor: colors.brandBright,
        tabBarInactiveTintColor: colors.muted,
        // Explicit height: Bebas Neue sits low in its box and was getting clipped.
        tabBarStyle: {
          backgroundColor: colors.section,
          borderTopColor: colors.line,
          height: 62 + insets.bottom,
          paddingTop: 4,
          paddingBottom: insets.bottom + 4,
        },
        tabBarLabelStyle: { fontFamily: font.display, fontSize: 15, lineHeight: 17, height: 17, letterSpacing: 1.2 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: (p) => <TabIcon name="speedometer" {...p} /> }} />
      <Tabs.Screen name="people" options={{ title: 'People', tabBarIcon: (p) => <TabIcon name="people" {...p} /> }} />
      <Tabs.Screen name="register" options={{ title: 'Register', tabBarIcon: (p) => <TabIcon name="person-add" {...p} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: (p) => <TabIcon name="settings" {...p} /> }} />
    </Tabs>
  );
}
