import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, Text } from 'react-native';
import { B, Button, Card, ErrorText, Field, H3, P, Row, Screen, confirmAsync, notify, toast } from '@/components/ui';
import { colors } from '@/lib/theme';
import { sampleData, toCSV } from '@/lib/logic';
import { useStore } from '@/lib/store';

const stamp = () => new Date().toISOString().slice(0, 10);

/** Web: download a file. Phone: open the share sheet (AirDrop, email, Files…). */
async function exportText(filename: string, text: string, type: string) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } else {
    await Share.share({ title: filename, message: text });
  }
}

function pickFileOnWeb(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/json,.json' });
    input.onchange = async () => resolve(input.files?.[0] ? await input.files[0].text() : null);
    input.click();
  });
}

export default function Settings() {
  const store = useStore();
  const [name, setName] = useState(store.data.eventName);
  const n = store.data.people.length;
  const { sync } = store;
  const online = sync.mode === 'online';

  return (
    <Screen>
      <Card>
        <H3>Event</H3>
        <Field label="Event name" value={name} onChangeText={setName} />
        <Row>
          <Button
            title="Save name"
            onPress={() => {
              if (!name.trim()) return;
              store.setEventName(name.trim());
              toast('Event name saved');
            }}
          />
        </Row>
      </Card>

      <Card>
        <H3>Crew</H3>
        <P>
          Signed in on this device as <B>{store.crewName}</B>
          {store.crew?.email ? ` (${store.crew.email})` : ''}
          {store.isAdmin && online ? ' · admin' : ''}.
        </P>
        <Row style={{ marginTop: 8 }}>
          {online ? <Button title={store.isAdmin ? 'Manage crew' : 'View crew'} onPress={() => router.push('/crew')} /> : null}
          <Button title={online ? 'Sign out' : 'Lock / switch crew member'} onPress={store.lock} />
        </Row>
      </Card>

      <Card>
        <H3>Data</H3>
        {online ? (
          <P small>
            <Text style={{ color: sync.connected ? colors.ok : colors.warn }}>{sync.connected ? '● Live' : '● Offline'}</Text>
            {' · '}
            {n} {n === 1 ? 'person' : 'people'} shared with all crew devices.
            {sync.pending ? ` ${sync.pending} change${sync.pending === 1 ? '' : 's'} waiting to send.` : ' Everything is saved.'}
          </P>
        ) : (
          <P muted small>
            Records are saved on this device only ({n} {n === 1 ? 'person' : 'people'}). Add the live database settings to
            share them across crew devices.
          </P>
        )}
        {sync.error ? <ErrorText>{sync.error}</ErrorText> : null}
        <Row style={{ marginTop: 10 }}>
          <Button title="Export spreadsheet (CSV)" onPress={() => exportText(`pev-check-${stamp()}.csv`, toCSV(store.data.people), 'text/csv')} />
          <Button
            title="Download backup"
            onPress={() => exportText(`pev-check-backup-${stamp()}.json`, JSON.stringify(store.data, null, 2), 'application/json')}
          />
          {Platform.OS === 'web' ? (
            <Button
              title="Restore backup"
              onPress={async () => {
                const text = await pickFileOnWeb();
                if (!text || !(await confirmAsync(online ? 'Replace ALL shared data with this backup?' : 'Replace all data on this device with this backup?'))) return;
                try {
                  store.replaceAll(text);
                  toast('Backup restored');
                } catch (e) {
                  notify('Could not restore', (e as Error).message);
                }
              }}
            />
          ) : null}
          <Button
            title="Load sample data"
            onPress={() => {
              store.addMany(sampleData());
              toast('Sample people added');
              router.navigate('/');
            }}
          />
        </Row>
        <Row style={{ marginTop: 10, display: !online || store.isAdmin ? 'flex' : 'none' }}>
          <Button
            title="Erase all data"
            variant="danger"
            onPress={async () => {
              if (!(await confirmAsync('Erase all data?', online ? `This deletes all ${n} records for every crew device.` : `This deletes all ${n} records on this device.`, 'Continue'))) return;
              if (!(await confirmAsync('Are you sure?', "This can't be undone.", 'Erase everything'))) return;
              store.clear();
              toast('All data erased');
            }}
          />
        </Row>
      </Card>
    </Screen>
  );
}
