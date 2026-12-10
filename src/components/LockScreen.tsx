import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { useStore } from '@/lib/store';
import { colors, font, logos } from '@/lib/theme';
import { Button, Card, ErrorText, Eyebrow, Field, H1 } from './ui';

export function LockScreen() {
  const { unlock, signIn, lock, removedFromCrew, crewNames, loadCrewNames, sync } = useStore();
  const online = sync.mode === 'online';
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (online) loadCrewNames().then((m) => m && setErr(m));
  }, [online, loadCrewNames]);

  const submit = async () => {
    setErr('');
    if (!online) {
      if (!name.trim()) return setErr('Enter your name');
      if (code.trim() !== CONFIG.crewPasscode) return setErr('Wrong passcode');
      return unlock(name.trim());
    }
    if (!name) return setErr('Pick your name from the list');
    if (!code.trim()) return setErr('Enter your PIN');
    setBusy(true);
    const msg = await signIn(name, code);
    setBusy(false);
    if (msg) setErr(msg);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>
          <Image source={logos.games} style={s.logo} resizeMode="contain" accessibilityLabel="The Mini PEV Games logo" />
          <Eyebrow style={{ textAlign: 'center' }}>
            {CONFIG.event.shortDate} · {CONFIG.event.venue}
          </Eyebrow>
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <H1 accent="CHECK-IN">CREW</H1>
          </View>
          {removedFromCrew ? (
            <Card style={s.card}>
              <Text style={s.msg}>
                That name has been taken off the crew list. Ask an event admin to add you back, then sign in again.
              </Text>
              <Button title="Sign out" onPress={lock} style={{ marginTop: 12 }} />
            </Card>
          ) : online ? (
            <Card style={s.card}>
              <Text style={s.label}>YOUR NAME</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(!open)}
                style={[s.select, open && { borderColor: colors.brandBright }]}
              >
                <Text style={[s.selectText, !name && { color: colors.placeholder }]}>{name || 'Pick your name'}</Text>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {open ? (
                <View style={s.list}>
                  {crewNames.length ? (
                    crewNames.map((c) => (
                      <Pressable
                        key={c.name}
                        onPress={() => {
                          setName(c.name);
                          setOpen(false);
                          setErr('');
                        }}
                        style={({ pressed }) => [s.option, (pressed || c.name === name) && { backgroundColor: colors.field }]}
                      >
                        <Text style={[s.optionText, c.name === name && { color: colors.brandBright }]}>
                          {c.name}
                          {c.has_pin ? '' : <Text style={{ color: colors.muted, fontSize: 13 }}>  · no PIN yet</Text>}
                        </Text>
                      </Pressable>
                    ))
                  ) : (
                    <Text style={[s.optionText, { color: colors.muted, padding: 12 }]}>No crew added yet</Text>
                  )}
                </View>
              ) : null}
              <View style={{ height: 14 }} />
              <Field
                label="PIN"
                value={code}
                onChangeText={(t) => setCode(t.replace(/[^0-9]/g, '').slice(0, 8))}
                secureTextEntry
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={8}
                autoComplete="off"
                onSubmitEditing={submit}
                returnKeyType="go"
              />
              <ErrorText>{err}</ErrorText>
              <Button
                title={busy ? 'Please wait…' : 'Sign in'}
                variant="primary"
                onPress={submit}
                disabled={busy}
                style={{ marginTop: 4 }}
              />
            </Card>
          ) : (
            <Card style={s.card}>
              <Field label="Your name" value={name} onChangeText={setName} placeholder="e.g. Sam – Gate A" autoCapitalize="words" />
              <Field
                label="Crew passcode"
                value={code}
                onChangeText={setCode}
                secureTextEntry
                autoCapitalize="none"
                onSubmitEditing={submit}
                returnKeyType="go"
              />
              <ErrorText>{err}</ErrorText>
              <Button title="Enter" variant="primary" onPress={submit} style={{ marginTop: 4 }} />
            </Card>
          )}
          <Image source={logos.erider} style={s.erider} resizeMode="contain" accessibilityLabel="E-Rider Racing" />
          <Text style={s.foot}>Crew access only</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  inner: { width: '100%', maxWidth: 400, alignItems: 'stretch' },
  logo: { width: 150, height: 132, alignSelf: 'center', marginBottom: 14 },
  card: { padding: 20 },
  erider: { width: 130, height: 28, alignSelf: 'center', marginTop: 18, opacity: 0.9 },
  msg: { color: colors.text2, fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  label: { color: colors.muted, fontFamily: font.semibold, fontSize: 12, letterSpacing: 1.2, marginBottom: 6 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 2,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  selectText: { color: colors.ink, fontFamily: font.medium, fontSize: 16 },
  list: { borderWidth: 1, borderTopWidth: 0, borderColor: colors.line, backgroundColor: colors.card, maxHeight: 260, overflow: 'scroll' },
  option: { paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  optionText: { color: colors.ink, fontFamily: font.medium, fontSize: 16 },
  foot: { textAlign: 'center', color: colors.muted, fontFamily: font.body, fontSize: 13, marginTop: 8 },
});
