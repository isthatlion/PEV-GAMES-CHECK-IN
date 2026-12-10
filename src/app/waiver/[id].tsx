import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NotFound } from '@/components/NotFound';
import { SignaturePad, type SignaturePadHandle } from '@/components/SignaturePad';
import { goBack, B, Button, Card, Checkbox, ErrorText, Field, P, Screen, toast } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { fullName, roleLabel } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';

export default function WaiverScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const { refreshPerson } = store;
  // Load this person's latest record so we never act on stale data.
  useEffect(() => {
    if (id) refreshPerson(String(id));
  }, [id, refreshPerson]);
  const p = store.get(id);
  const pad = useRef<SignaturePadHandle>(null);
  const [signer, setSigner] = useState(() => (p ? (p.isMinor ? p.guardianName : fullName(p)) : ''));
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState('');
  const [signing, setSigning] = useState(false);
  if (!p) return <NotFound />;

  const submit = () => {
    const e = !signer.trim()
      ? "Please enter the signer's full name."
      : !agree
        ? 'Please tick the box to agree.'
        : pad.current?.isEmpty()
          ? 'Please sign in the box.'
          : '';
    if (e) return setErr(e);
    store.update(
      id,
      {
        waiver: {
          type: 'digital',
          signedAt: new Date().toISOString(),
          signerName: signer.trim(),
          signerIsGuardian: p.isMinor,
          signature: pad.current!.get(),
          version: CONFIG.waiverVersion,
          witnessedBy: store.crewName,
        },
      },
      `Waiver signed by ${signer.trim()}`
    );
    toast('Waiver signed — hand the device back to crew');
    goBack({ pathname: '/person/[id]', params: { id } });
  };

  return (
    // Page scrolling pauses while a finger is on the signature box.
    <Screen scrollEnabled={!signing}>
      <Stack.Screen options={{ title: `${roleLabel(p.role)} waiver` }} />
      <P muted>Hand the device to {p.isMinor ? 'the parent or guardian' : 'the participant'} to read and sign.</P>
      <Card style={{ marginTop: 8 }}>
        <P>
          <B>Event:</B> {store.data.eventName}
        </P>
        <P>
          <B>Participant:</B> {fullName(p)}
          {p.isMinor ? ' (minor)' : ''}
        </P>
        <ScrollView style={s.text} nestedScrollEnabled>
          <Text style={{ fontSize: 15, lineHeight: 22, color: colors.text2, fontFamily: font.body }}>{CONFIG.waivers[p.role]}</Text>
        </ScrollView>
        <Field
          label={p.isMinor ? 'Parent / guardian full name' : 'Your full name'}
          value={signer}
          onChangeText={setSigner}
          autoCapitalize="words"
        />
        <Checkbox
          checked={agree}
          onChange={setAgree}
          label={`I have read and agree to this waiver${p.isMinor ? ` on behalf of ${fullName(p)}` : ''}.`}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontFamily: font.display, fontSize: 16, letterSpacing: 1.5, color: colors.muted }}>SIGNATURE</Text>
          <Button title="Clear" variant="ghost" small onPress={() => pad.current?.clear()} />
        </View>
        <SignaturePad ref={pad} onDrawStart={() => setSigning(true)} onDrawEnd={() => setSigning(false)} />
        <ErrorText>{err}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <Button title="Cancel" onPress={() => goBack({ pathname: '/person/[id]', params: { id } })} style={{ flex: 1 }} />
          <Button title="Submit signed waiver" variant="primary" onPress={submit} style={{ flex: 1.4 }} />
        </View>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  text: {
    maxHeight: 320,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 2,
    padding: 14,
    marginVertical: 12,
  },
});
