/*
 * Connection to the live database, always visible:
 *  - SyncLight: small dot + word in the top bar (LIVE / OFFLINE / SENDING).
 *  - SyncBanner: a full-width warning under the top bar when sync has stopped or a change was refused.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';

/** True once `cond` has held for `ms` (avoids flashing "offline" while connecting). */
function useSustained(cond: boolean, ms: number) {
  const [fired, setFired] = useState(false);
  useEffect(() => {
    if (!cond) return;
    const t = setTimeout(() => setFired(true), ms);
    return () => {
      clearTimeout(t);
      setFired(false);
    };
  }, [cond, ms]);
  return cond && fired;
}

export function SyncLight() {
  const { sync } = useStore();
  const offline = useSustained(sync.mode === 'online' && !sync.connected, 4000);
  if (sync.mode !== 'online') return null;
  const [label, color] = offline
    ? ['OFFLINE', colors.bad]
    : sync.pending
      ? ['SENDING', colors.warn]
      : sync.connected
        ? ['LIVE', colors.ok]
        : ['CONNECTING', colors.muted];
  return (
    <View style={s.light} accessibilityLabel={`Database: ${label.toLowerCase()}`}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={[s.lightText, { color }]}>{label}</Text>
    </View>
  );
}

export function SyncBanner() {
  const { sync } = useStore();
  const offline = useSustained(sync.mode === 'online' && !sync.connected, 4000);
  const [hiddenError, setHiddenError] = useState('');
  const error = sync.error && sync.error !== hiddenError ? sync.error : '';
  if (sync.mode !== 'online' || (!offline && !error)) return null;
  return (
    <View style={s.banner}>
      {offline ? (
        <Text style={s.bannerText}>
          <Text style={s.bold}>NO CONNECTION TO THE DATABASE. </Text>
          Other crew can&apos;t see your changes{sync.pending ? ` (${sync.pending} waiting)` : ''}, and you may not be seeing theirs.
          Your changes are saved on this device and will send when you reconnect. Check the Wi-Fi.
        </Text>
      ) : (
        <Pressable onPress={() => setHiddenError(sync.error)}>
          <Text style={s.bannerText}>
            <Text style={s.bold}>{error} </Text>
            Tap to dismiss.
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  light: { flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  lightText: { fontFamily: font.display, fontSize: 15, letterSpacing: 1.2, lineHeight: 17 },
  banner: { backgroundColor: '#7F1D1D', borderBottomWidth: 1, borderBottomColor: colors.bad, paddingHorizontal: 14, paddingVertical: 10 },
  bannerText: { color: '#FFF', fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  bold: { fontFamily: font.bold },
});
