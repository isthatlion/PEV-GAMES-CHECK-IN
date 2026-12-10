import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { LockScreen } from '@/components/LockScreen';
import { Loading, ToastHost } from '@/components/ui';
import { StoreProvider, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <Gate />
    </StoreProvider>
  );
}

function Gate() {
  const { ready, crew } = useStore();
  if (!ready) return <Loading />;
  if (!crew) return <LockScreen />;
  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerTransparent: false,
          headerStyle: { backgroundColor: colors.ink },
          headerTintColor: '#fff',
          headerTitleStyle: { color: '#fff', fontWeight: '700' },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="person/[id]" options={{ title: 'Person' }} />
        <Stack.Screen name="edit/[id]" options={{ title: 'Edit details' }} />
        <Stack.Screen name="waiver/[id]" options={{ title: 'Waiver' }} />
        <Stack.Screen name="inspect/[id]" options={{ title: 'Inspection' }} />
      </Stack>
      <ToastHost />
    </View>
  );
}
