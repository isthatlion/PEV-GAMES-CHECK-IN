import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';
import { Button, Card, ErrorText, Field } from './ui';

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
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.ink }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <Card style={s.card}>
          <View style={s.logo}>
            <Text style={{ fontSize: 30 }}>⚡</Text>
          </View>
          <Text style={s.title}>Mini PEV Check</Text>
          <Text style={s.sub}>Crew access only</Text>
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
          <Button title="Enter" variant="primary" onPress={submit} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, padding: 24 },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center', color: colors.ink },
  sub: { color: colors.muted, textAlign: 'center', marginBottom: 18, marginTop: 2 },
});
