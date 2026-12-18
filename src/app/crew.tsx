/* Crew list: who may sign in. Admins add crew, set PINs, and choose who else is an admin. */
import { ChangePinForm } from '@/components/ChangePin';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { B, Badge, Button, Card, Checkbox, ErrorText, Field, H3, P, Row, Screen, confirmAsync, toast } from '@/components/ui';
import { useStore, type CrewMember } from '@/lib/store';
import { colors, font } from '@/lib/theme';

const digits = (t: string) => t.replace(/[^0-9]/g, '').slice(0, 8);
/** New PINs: 6–8 digits and not an obvious one (the database checks the same). */
const EASY = ['123456', '1234567', '12345678', '654321', '7654321', '87654321', '012345', '123123', '121212'];
const pinProblem = (p: string) =>
  !/^[0-9]{6,8}$/.test(p) ? '6 to 8 digits' : /^(.)\1*$/.test(p) || EASY.includes(p) ? 'Too easy to guess. Pick another' : null;

export default function Crew() {
  const { crewList, isAdmin, saveCrew, setPin } = useStore();
  const [name, setName] = useState('');
  const [pin, setPinText] = useState('');
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setErr('');
    const n = name.trim();
    if (!n) return setErr('Enter a name');
    const bad = pinProblem(pin);
    if (bad) return setErr(`Give them a PIN: ${bad}`);
    if (crewList.some((c) => c.name.toLowerCase() === n.toLowerCase())) return setErr(`${n} is already on the crew`);
    setBusy(true);
    let msg = await saveCrew({ name: n, isAdmin: admin });
    if (!msg) msg = await setPin(n, pin);
    setBusy(false);
    if (msg) return setErr(msg.includes('duplicate') ? 'That name is too close to someone already on the crew' : msg);
    toast(`${n} added — temporary PIN set`);
    setName('');
    setPinText('');
    setAdmin(false);
  };

  return (
    <Screen>
      {isAdmin ? (
        <Card>
          <H3>Add crew member</H3>
          <P muted small>
            Give them a temporary PIN and tell it to them in person. The first time they sign in, the app asks them to pick
            their own PIN, so you won’t know it. The name is also how their actions show in the activity log, so use one people
            recognise (e.g. “Sam B”).
          </P>
          <View style={{ height: 10 }} />
          <Row>
            <Field half label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
            <Field
              half
              label="Temporary PIN (6–8 digits)"
              value={pin}
              onChangeText={(t) => setPinText(digits(t))}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={8}
              onSubmitEditing={add}
            />
          </Row>
          <Checkbox checked={admin} onChange={setAdmin} label="Admin (can manage crew, set PINs, delete people, erase or restore data)" />
          <ErrorText>{err}</ErrorText>
          <Row>
            <Button title={busy ? 'Adding…' : 'Add to crew'} variant="primary" onPress={add} disabled={busy} />
          </Row>
        </Card>
      ) : null}

      <Card>
        <H3>Crew ({crewList.length})</H3>
        {crewList.map((m) => (
          <CrewRow key={m.name} m={m} />
        ))}
        {!isAdmin ? (
          <P muted small>
            Only <B>admins</B> can add crew or set PINs.
          </P>
        ) : null}
      </Card>
    </Screen>
  );
}

function CrewRow({ m }: { m: CrewMember }) {
  const { isAdmin, crew, saveCrew, removeCrew, setPin } = useStore();
  const [editing, setEditing] = useState(false);
  const [pin, setPinText] = useState('');
  const [err, setErr] = useState('');
  const me = m.name === crew?.name;

  const savePin = async () => {
    const bad = pinProblem(pin);
    if (bad) return setErr(bad);
    const msg = await setPin(m.name, pin);
    if (msg) return setErr(msg);
    toast(`Temporary PIN set for ${m.name}: they'll pick their own when they sign in`);
    setEditing(false);
    setPinText('');
    setErr('');
  };

  return (
    <View style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 160 }}>
          <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>
            {m.name} {me ? <Text style={{ color: colors.muted }}>(you)</Text> : null}
          </Text>
        </View>
        {m.isAdmin ? <Badge label="ADMIN" bg={colors.badBg} fg={colors.brandBright} /> : null}
        {!m.hasPin ? <Badge label="NO PIN — CAN'T SIGN IN" bg={colors.todoBg} fg={colors.warn} /> : null}
        {m.hasPin && m.mustChangePin ? <Badge label="TEMPORARY PIN" bg={colors.todoBg} fg={colors.warn} /> : null}
      </View>
      {isAdmin ? (
        <Row>
          <Button small title={me ? 'Change my PIN' : m.hasPin ? 'Reset PIN (temporary)' : 'Set temporary PIN'} onPress={() => setEditing(!editing)} />
          {!me ? (
            <>
              <Button
                small
                title={m.isAdmin ? 'Make crew' : 'Make admin'}
                onPress={async () => {
                  const msg = await saveCrew({ name: m.name, isAdmin: !m.isAdmin });
                  toast(msg ?? 'Saved');
                }}
              />
              <Button
                small
                variant="danger"
                title="Remove"
                onPress={async () => {
                  if (!(await confirmAsync(`Remove ${m.name}?`, 'They will no longer be able to open the app.', 'Remove'))) return;
                  const msg = await removeCrew(m.name);
                  toast(msg ?? `${m.name} removed`);
                }}
              />
            </>
          ) : null}
        </Row>
      ) : null}
      {editing && me ? (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.lineStrong, paddingLeft: 12 }}>
          <ChangePinForm onDone={() => setEditing(false)} />
        </View>
      ) : editing ? (
        <View style={{ gap: 4 }}>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field
              half
              label={`Temporary PIN for ${m.name}`}
              value={pin}
              onChangeText={(t) => setPinText(digits(t))}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={8}
              onSubmitEditing={savePin}
            />
            <Button small variant="primary" title="Save PIN" onPress={savePin} />
          </Row>
          <ErrorText>{err}</ErrorText>
          <P muted small>Signs {m.name} out on every device. Tell them the PIN in person; they’ll choose their own next sign-in.</P>
        </View>
      ) : null}
    </View>
  );
}
