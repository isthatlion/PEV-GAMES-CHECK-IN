import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { useStore } from '@/lib/store';
import { colors, font, logos } from '@/lib/theme';
import { Button, Card, ErrorText, Eyebrow, Field, H1 } from './ui';

export function LockScreen() {
  const { unlock } = useStore();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    if (!name.trim()) return setErr('Enter your name');
    if (code.trim() !== CONFIG.crewPasscode) return setErr('Wrong passcode');
    unlock(name.trim());
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>
          <Image source={{ uri: logos.games }} style={s.logo} resizeMode="contain" accessibilityLabel="The Mini PEV Games logo" />
          <Eyebrow style={{ textAlign: 'center' }}>
            {CONFIG.event.shortDate} · {CONFIG.event.venue}
          </Eyebrow>
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <H1 accent="CHECK-IN">CREW</H1>
          </View>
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
          <Image source={{ uri: logos.erider }} style={s.erider} resizeMode="contain" accessibilityLabel="E-Rider Racing" />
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
  foot: { textAlign: 'center', color: colors.muted, fontFamily: font.body, fontSize: 13, marginTop: 8 },
});
