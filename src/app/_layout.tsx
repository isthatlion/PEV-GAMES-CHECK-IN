import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { LockScreen } from '@/components/LockScreen';
import { SyncBanner } from '@/components/SyncStatus';
import { Loading, ToastHost } from '@/components/ui';
import { StoreProvider, useStore } from '@/lib/store';
import { colors, navHeader } from '@/lib/theme';

export default function RootLayout() {
  // If a font fails to load, carry on with the system font rather than hang.
  const [loaded, error] = useFonts({
    BebasNeue_400Regular,
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
  });
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <StoreProvider>{loaded || error ? <Gate /> : <Loading />}</StoreProvider>
    </View>
  );
}

function Gate() {
  const { ready, crew } = useStore();
  if (!ready) return <Loading />;
  if (!crew) return <LockScreen />;
  return (
    <View style={{ flex: 1 }}>
      <SyncBanner />
      <Stack
        screenOptions={{
          ...navHeader,
          headerTransparent: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="person/[id]" options={{ title: 'Person' }} />
        <Stack.Screen name="edit/[id]" options={{ title: 'Edit details' }} />
        <Stack.Screen name="waiver/[id]" options={{ title: 'Waiver', gestureEnabled: false }} />
        <Stack.Screen name="inspect/[id]" options={{ title: 'Inspection' }} />
        <Stack.Screen name="crew" options={{ title: 'Crew' }} />
        <Stack.Screen name="import" options={{ title: 'Import ticket list' }} />
      </Stack>
      <ToastHost />
    </View>
  );
}
