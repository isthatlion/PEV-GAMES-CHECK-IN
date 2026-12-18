/* Crew choose their own PIN: forced after an admin sets a temporary one, or any time from Settings. */
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useStore } from '@/lib/store';
import { colors, font, logos } from '@/lib/theme';
import { Button, Card, ErrorText, Field, H1, P, toast } from './ui';

const EASY = ['123456', '1234567', '12345678', '654321', '7654321', '87654321', '012345', '123123', '121212'];
const digits = (t: string) => t.replace(/[^0-9]/g, '').slice(0, 8);

export function ChangePinForm({ forced, onDone }: { forced?: boolean; onDone?: () => void }) {
  const { changeMyPin } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr('');
    if (!current) return setErr(forced ? 'Type the temporary PIN you were given' : 'Type your current PIN');
    if (!/^[0-9]{6,8}$/.test(next)) return setErr('Your new PIN must be 6 to 8 digits');
    if (/^(.)\1*$/.test(next) || EASY.includes(next)) return setErr('That PIN is too easy to guess. Pick another');
    if (next !== again) return setErr("The two new PINs don't match");
    if (next === current) return setErr('Pick a PIN that is different from your current one');
    setBusy(true);
    const msg = await changeMyPin(current, next);
    setBusy(false);
    if (msg) return setErr(msg);
    setCurrent('');
    setNext('');
    setAgain('');
    toast('Your new PIN is set');
    onDone?.();
  };

  const pinProps = { secureTextEntry: true, keyboardType: 'number-pad' as const, inputMode: 'numeric' as const, maxLength: 8 };
  return (
    <View>
      <Field label={forced ? 'Temporary PIN (from your admin)' : 'Current PIN'} value={current} onChangeText={(t) => setCurrent(digits(t))} {...pinProps} />
      <Field label="New PIN (6–8 digits)" value={next} onChangeText={(t) => setNext(digits(t))} {...pinProps} />
      <Field label="New PIN again" value={again} onChangeText={(t) => setAgain(digits(t))} onSubmitEditing={submit} {...pinProps} />
      <ErrorText>{err}</ErrorText>
      <Button title={busy ? 'Saving…' : 'Save my PIN'} variant="primary" disabled={busy} onPress={submit} />
      <P small muted style={{ marginTop: 8 }}>
        Keep it to yourself. Changing it signs you out on your other devices.
      </P>
    </View>
  );
}

/** Shown instead of the app until someone with a temporary PIN picks their own. */
export function ChangePinScreen() {
  const { crewName, lock } = useStore();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>
          <Image source={logos.games} style={s.logo} resizeMode="contain" accessibilityLabel="The Mini PEV Games logo" />
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <H1 accent="PIN">PICK YOUR</H1>
          </View>
          <Card style={{ padding: 20 }}>
            <Text style={s.msg}>
              Hi {crewName}. You signed in with a temporary PIN from an admin. Choose your own PIN to continue. Only you will
              know it.
            </Text>
            <ChangePinForm forced />
            <Button title="Sign out" variant="ghost" small onPress={lock} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  inner: { width: '100%', maxWidth: 400, alignItems: 'stretch' },
  logo: { width: 120, height: 106, alignSelf: 'center', marginBottom: 12 },
  msg: { color: colors.text2, fontFamily: font.body, fontSize: 15, lineHeight: 21, marginBottom: 14 },
});
