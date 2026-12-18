import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { ChangePinForm } from '@/components/ChangePin';
import { B, Button, Card, ErrorText, Field, H3, P, Row, Screen, confirmAsync, notify, toast } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { colors } from '@/lib/theme';
import { exportTable, sampleData } from '@/lib/logic';
import { buildXlsx } from '@/lib/xlsx';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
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

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Excel file of everyone. Web: downloads it. Phone: opens the share sheet (Files, email, AirDrop…). */
async function exportExcel(people: Parameters<typeof exportTable>[0]) {
  const { header, rows } = exportTable(people);
  const bytes = buildXlsx('People', header, rows);
  const filename = `pev-check-${stamp()}.xlsx`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_TYPE }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_TYPE, UTI: 'org.openxmlformats.spreadsheetml.sheet', dialogTitle: filename });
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
          {store.isAdmin && online ? ' · admin' : ''}.
        </P>
        <Row style={{ marginTop: 8 }}>
          {online ? <Button title={store.isAdmin ? 'Manage crew' : 'View crew'} onPress={() => router.push('/crew')} /> : null}
          <Button title={online ? 'Sign out' : 'Lock / switch crew member'} onPress={store.lock} />
        </Row>
        {online ? <MyPin /> : null}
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
          <Button
            title="Export spreadsheet (Excel)"
            onPress={() => exportExcel(store.data.people).catch((e) => notify('Could not export', (e as Error).message))}
          />
          <Button
            title="Download backup"
            onPress={() => exportText(`pev-check-backup-${stamp()}.json`, JSON.stringify(store.data, null, 2), 'application/json')}
          />
        </Row>
      </Card>

      {store.isAdmin || !online ? (
        <Card>
          <H3>Ticket list</H3>
          <P small muted>
            Create racer and spectator profiles from the ticketing site&rsquo;s attendee CSV. You see a preview first, and an
            import can be undone.
          </P>
          <Row style={{ marginTop: 8 }}>
            <Button title="Import ticket list (CSV)" onPress={() => router.push('/import')} />
          </Row>
        </Card>
      ) : null}
      {store.isAdmin || !online ? <DeviceModelsCard /> : null}
      {store.isAdmin ? <AdminTools /> : null}
    </Screen>
  );
}

type Danger = { word: 'ERASE' | 'RESTORE'; text?: string } | null;

/** Admins keep the model lists that the register form offers in its dropdown, one list per race class. */
/** "Change my PIN": any signed-in crew member, needs their current PIN. */
function MyPin() {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 10 }}>
      {open ? (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.lineStrong, paddingLeft: 12, marginTop: 4 }}>
          <ChangePinForm onDone={() => setOpen(false)} />
          <Button small variant="ghost" title="Cancel" onPress={() => setOpen(false)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
        </View>
      ) : (
        <Button small title="Change my PIN" onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }} />
      )}
    </View>
  );
}

function DeviceModelsCard() {
  const store = useStore();
  const saved = store.data.deviceModels ?? {};
  const [text, setText] = useState<Record<string, string>>(() =>
    Object.fromEntries(CONFIG.deviceTypes.map((t) => [t, (saved[t] ?? []).join('\n')]))
  );
  const [open, setOpen] = useState(false);
  const parse = (v: string) => [...new Set(v.split('\n').map((l) => l.trim()).filter(Boolean))];
  const total = CONFIG.deviceTypes.reduce((n, t) => n + (saved[t]?.length ?? 0), 0);

  return (
    <Card>
      <H3>Device models</H3>
      <P small muted>
        The models crew can pick from when registering a racer, one list per race class. &ldquo;Other&rdquo; is always
        offered too. If a class has no models, the form shows a plain text box.
      </P>
      {!store.deviceModelsReady ? (
        <ErrorText>
          The database needs one update first: run supabase/05-device-models.sql in Supabase → SQL Editor, then reload.
        </ErrorText>
      ) : !open ? (
        <Row style={{ marginTop: 8 }}>
          <Button title={total ? `Edit lists (${total} models)` : 'Add models'} onPress={() => setOpen(true)} />
        </Row>
      ) : (
        <>
          {CONFIG.deviceTypes.map((t) => (
            <Field
              key={t}
              label={`${t} — one model per line`}
              value={text[t]}
              onChangeText={(v) => setText((cur) => ({ ...cur, [t]: v }))}
              multiline
              placeholder={t === 'Onewheel' ? 'Onewheel GT\nOnewheel Pint X' : t === 'EUC' ? 'Begode Master\nInMotion V13' : 'Evolve Hadean\nBackfire G5'}
            />
          ))}
          <Row>
            <Button title="Cancel" onPress={() => setOpen(false)} />
            <Button
              title="Save lists"
              variant="primary"
              onPress={() => {
                const models = Object.fromEntries(CONFIG.deviceTypes.map((t) => [t, parse(text[t] ?? '')]));
                store.setDeviceModels(models);
                setText(Object.fromEntries(CONFIG.deviceTypes.map((t) => [t, models[t].join('\n')])));
                setOpen(false);
                toast('Device models saved');
              }}
            />
          </Row>
        </>
      )}
    </Card>
  );
}

/** Admin-only tools that change everyone's data. Each needs the confirm word typed out. */
function AdminTools() {
  const store = useStore();
  const online = store.sync.mode === 'online';
  const n = store.data.people.length;
  const [danger, setDanger] = useState<Danger>(null);
  const [typed, setTyped] = useState('');

  const cancel = () => {
    setDanger(null);
    setTyped('');
  };
  const go = () => {
    if (!danger || typed.trim().toUpperCase() !== danger.word) return;
    if (danger.word === 'ERASE') {
      store.clear();
      toast('All data erased');
    } else {
      try {
        store.replaceAll(danger.text ?? '');
        toast('Backup restored');
      } catch (e) {
        notify('Could not restore', (e as Error).message);
      }
    }
    cancel();
  };

  let backupCount = 0;
  if (danger?.word === 'RESTORE') {
    try {
      backupCount = (JSON.parse(danger.text ?? '') as { people?: unknown[] }).people?.length ?? 0;
    } catch {
      backupCount = 0;
    }
  }

  return (
    <Card style={{ borderColor: colors.brand }}>
      <H3>Admin tools</H3>
      <P muted small>
        Only admins see this. These change {online ? 'the data on every crew device' : 'all data on this device'}.
      </P>
      <Row style={{ marginTop: 10 }}>
        {Platform.OS === 'web' ? (
          <Button
            title="Restore backup"
            onPress={async () => {
              const text = await pickFileOnWeb();
              if (text) setDanger({ word: 'RESTORE', text });
            }}
          />
        ) : null}
        <Button
          title="Load sample data"
          onPress={async () => {
            if (
              !(await confirmAsync(
                'Add sample people?',
                online ? 'This adds 9 made-up people to the LIVE list every crew member sees. Use it for testing only.' : 'Adds 9 made-up people for testing.',
                'Add samples'
              ))
            )
              return;
            store.addMany(sampleData());
            toast('Sample people added');
            router.navigate('/');
          }}
        />
        <Button title="Erase all data" variant="danger" onPress={() => setDanger({ word: 'ERASE' })} />
      </Row>

      {danger ? (
        <View style={{ marginTop: 14, padding: 12, borderWidth: 1, borderColor: colors.bad, backgroundColor: colors.badBg, gap: 8 }}>
          <P>
            {danger.word === 'ERASE' ? (
              <>
                This permanently deletes <B>all {n} people</B>, their waivers, check-ins, inspections and activity
                {online ? ' for every crew device' : ''}. It can&apos;t be undone.
              </>
            ) : (
              <>
                This replaces <B>all {n} people</B> with the <B>{backupCount}</B> in the backup file
                {online ? ', for every crew device' : ''}.
              </>
            )}
          </P>
          <Field
            label={`Type ${danger.word} to confirm`}
            value={typed}
            onChangeText={setTyped}
            autoCapitalize="characters"
            autoCorrect={false}
            onSubmitEditing={go}
          />
          <Row>
            <Button title="Cancel" onPress={cancel} />
            <Button
              title={danger.word === 'ERASE' ? 'Erase everything' : 'Restore backup'}
              variant="danger"
              disabled={typed.trim().toUpperCase() !== danger.word}
              onPress={go}
            />
          </Row>
        </View>
      ) : null}
    </Card>
  );
}
