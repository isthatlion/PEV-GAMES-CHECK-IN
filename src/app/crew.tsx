/* Crew list: who may sign in. Admins can add, change and remove crew. */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { B, Badge, Button, Card, Checkbox, ErrorText, Field, H3, P, Row, Screen, confirmAsync, toast } from '@/components/ui';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';

export default function Crew() {
  const { crewList, isAdmin, crew, saveCrew, removeCrew } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');

  const add = async () => {
    setErr('');
    const e = email.trim().toLowerCase();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return setErr('Enter a name and a valid email');
    const msg = await saveCrew({ email: e, name, isAdmin: admin });
    if (msg) return setErr(msg);
    toast(`${name.trim()} added`);
    setName('');
    setEmail('');
    setAdmin(false);
  };

  return (
    <Screen>
      {isAdmin ? (
        <Card>
          <H3>Add crew member</H3>
          <P muted small>
            Add their email here, then they open the app, tap “First time? Create your account” and use that same email.
          </P>
          <View style={{ height: 10 }} />
          <Row>
            <Field half label="Name" value={name} onChangeText={setName} autoCapitalize="words" />
            <Field half label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          </Row>
          <Checkbox checked={admin} onChange={setAdmin} label="Admin (can manage crew and delete people)" />
          <ErrorText>{err}</ErrorText>
          <Row>
            <Button title="Add to crew" variant="primary" onPress={add} />
          </Row>
        </Card>
      ) : null}

      <Card>
        <H3>Crew ({crewList.length})</H3>
        {crewList.map((m) => (
          <View
            key={m.email}
            style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
          >
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>
                {m.name} {m.email === crew?.email ? <Text style={{ color: colors.muted }}>(you)</Text> : null}
              </Text>
              <Text style={{ color: colors.muted, fontFamily: font.body, fontSize: 13 }}>{m.email}</Text>
            </View>
            {m.isAdmin ? <Badge label="ADMIN" bg={colors.badBg} fg={colors.brandBright} /> : null}
            {isAdmin && m.email !== crew?.email ? (
              <Row>
                <Button
                  small
                  title={m.isAdmin ? 'Make crew' : 'Make admin'}
                  onPress={async () => {
                    const msg = await saveCrew({ ...m, isAdmin: !m.isAdmin });
                    toast(msg ?? 'Saved');
                  }}
                />
                <Button
                  small
                  variant="danger"
                  title="Remove"
                  onPress={async () => {
                    if (!(await confirmAsync(`Remove ${m.name}?`, 'They will no longer be able to open the app.', 'Remove'))) return;
                    const msg = await removeCrew(m.email);
                    toast(msg ?? `${m.name} removed`);
                  }}
                />
              </Row>
            ) : null}
          </View>
        ))}
        {!isAdmin ? (
          <P muted small>
            Only <B>admins</B> can add or remove crew.
          </P>
        ) : null}
      </Card>
    </Screen>
  );
}
