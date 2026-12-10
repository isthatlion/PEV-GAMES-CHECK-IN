import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { useStore } from '@/lib/store';
import { colors, font, logos } from '@/lib/theme';
import { Button, Card, ErrorText, Eyebrow, Field, H1 } from './ui';

export function LockScreen() {
  const { unlock, signIn, signUp, lock, notOnCrewEmail, sync } = useStore();
  const online = sync.mode === 'online';
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [newAccount, setNewAccount] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr('');
    if (!online) {
      if (!name.trim()) return setErr('Enter your name');
      if (code.trim() !== CONFIG.crewPasscode) return setErr('Wrong passcode');
      return unlock(name.trim());
    }
    if (!email.trim() || !code) return setErr('Enter your email and password');
    if (newAccount && code.length < 8) return setErr('Use at least 8 characters for your password');
    setBusy(true);
    const msg = newAccount ? await signUp(email, code) : await signIn(email, code);
    setBusy(false);
    if (msg) setErr(msg === 'Invalid login credentials' ? 'Wrong email or password' : msg);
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
          {notOnCrewEmail !== null ? (
            <Card style={s.card}>
              <Text style={s.msg}>
                You&apos;re signed in as <Text style={{ color: colors.ink }}>{notOnCrewEmail}</Text>, but that email isn&apos;t on the
                crew list yet. Ask an event admin to add you, then try again.
              </Text>
              <Button title="Sign out" onPress={lock} style={{ marginTop: 12 }} />
            </Card>
          ) : online ? (
            <Card style={s.card}>
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
              />
              <Field
                label={newAccount ? 'Choose a password' : 'Password'}
                value={code}
                onChangeText={setCode}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={newAccount ? 'new-password' : 'current-password'}
                textContentType={newAccount ? 'newPassword' : 'password'}
                onSubmitEditing={submit}
                returnKeyType="go"
              />
              <ErrorText>{err}</ErrorText>
              <Button
                title={busy ? 'Please wait…' : newAccount ? 'Create account' : 'Sign in'}
                variant="primary"
                onPress={submit}
                disabled={busy}
                style={{ marginTop: 4 }}
              />
              <Text style={s.switch} onPress={() => (setNewAccount(!newAccount), setErr(''))}>
                {newAccount ? 'Already have an account? Sign in' : 'First time? Create your account'}
              </Text>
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
  switch: { color: colors.brandBright, fontFamily: font.semibold, fontSize: 14, textAlign: 'center', marginTop: 14 },
  foot: { textAlign: 'center', color: colors.muted, fontFamily: font.body, fontSize: 13, marginTop: 8 },
});
