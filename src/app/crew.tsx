/* Crew list: who may sign in. Admins can add, change and remove crew. */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { B, Badge, Button, Card, Checkbox, ErrorText, Field, H3, P, Row, Screen, confirmAsync, toast } from '@/components/ui';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';

export default function Crew() {
  const { crewList, isAdmin, crew, saveCrew, removeCrew } = useStore();
  const [name, setName] = useState('');
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState('');

  const add = async () => {
    setErr('');
    const n = name.trim();
    if (!n) return setErr('Enter a name');
    if (crewList.some((c) => c.name.toLowerCase() === n.toLowerCase())) return setErr(`${n} is already on the crew`);
    const msg = await saveCrew({ name: n, isAdmin: admin });
    if (msg) return setErr(msg.includes('duplicate') ? 'That name is too close to someone already on the crew' : msg);
    toast(`${name.trim()} added`);
    setName('');
    setAdmin(false);
  };

  return (
    <Screen>
      {isAdmin ? (
        <Card>
          <H3>Add crew member</H3>
          <P muted small>
            They sign in by picking their name from the list and typing their name as the password. Use the name they&apos;ll
            recognise (e.g. “Sam B”) — it&apos;s also how their actions show in the activity log.
          </P>
          <View style={{ height: 10 }} />
          <Field label="Name" value={name} onChangeText={setName} autoCapitalize="words" onSubmitEditing={add} />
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
            key={m.name}
            style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
          >
            <View style={{ flex: 1, minWidth: 180 }}>
              <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>
                {m.name} {m.name === crew?.name ? <Text style={{ color: colors.muted }}>(you)</Text> : null}
              </Text>
            </View>
            {m.isAdmin ? <Badge label="ADMIN" bg={colors.badBg} fg={colors.brandBright} /> : null}
            {isAdmin && m.name !== crew?.name ? (
              <Row>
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
