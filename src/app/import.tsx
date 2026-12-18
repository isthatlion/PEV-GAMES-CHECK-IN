/* Import ticket list: pick the attendee CSV → preview exactly what will be created → Import. Undo per batch. */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { B, Button, Card, ErrorText, H3, P, Row, Screen, confirmAsync, toast } from '@/components/ui';
import { planImport, type ImportPlan } from '@/lib/importTickets';
import { fmtTime } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { colors, font } from '@/lib/theme';

async function pickCSV(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.csv,text/csv' });
      input.onchange = async () => resolve(input.files?.[0] ? await input.files[0].text() : null);
      input.click();
    });
  }
  const res = await DocumentPicker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  return new File(res.assets[0].uri).text();
}

export default function ImportScreen() {
  const store = useStore();
  const online = store.sync.mode === 'online';
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // Online: the database needs supabase/06-second-class-import.sql and 08-vip.sql first.
  const [dbReady, setDbReady] = useState<boolean | null>(online ? null : true);
  useEffect(() => {
    if (!online) return;
    supabase!
      .from('people')
      .select('second_class, import_batch, vip')
      .limit(1)
      .then(({ error }) => setDbReady(!error));
  }, [online]);

  const batches = useMemo(() => {
    const m = new Map<string, { n: number; at: string; started: number }>();
    for (const p of store.data.people) {
      if (!p.importBatch) continue;
      const b = m.get(p.importBatch) ?? { n: 0, at: p.createdAt, started: 0 };
      b.n++;
      if (p.waiver || p.checkedInAt || p.deviceCheck || p.gearCheck || p.secondClass?.deviceCheck) b.started++;
      m.set(p.importBatch, b);
    }
    return [...m.entries()].sort((a, b) => b[1].at.localeCompare(a[1].at));
  }, [store.data.people]);

  if (!store.isAdmin && online) return <Screen><P>Only event admins can import.</P></Screen>;

  const choose = async () => {
    setErr('');
    try {
      const text = await pickCSV();
      if (!text) return;
      setPlan(planImport(text, store.data.people, store.crewName));
    } catch (e) {
      setPlan(null);
      setErr((e as Error).message);
    }
  };

  const doImport = () => {
    if (!plan) return;
    setBusy(true);
    store.addMany(plan.create.map((c) => c.fields));
    toast(`Imported ${plan.create.length} profiles`);
    setPlan(null);
    setBusy(false);
  };

  const undo = async (batch: string, n: number, started: number) => {
    const ok = await confirmAsync(
      `Undo this import?`,
      `Deletes the ${n} profiles it created.${started ? ` ${started} of them already have a waiver, check-in or inspection recorded — that is deleted too.` : ''} Profiles added by hand are not touched.`,
      'Delete them'
    );
    if (ok) toast(`Removed ${store.removeBatch(batch)} imported profiles`);
  };

  const racers = plan?.create.filter((c) => c.fields.role === 'racer' && !c.guestOf) ?? [];
  const specs = plan?.create.filter((c) => c.fields.role === 'spectator' && !c.guestOf) ?? [];
  const guests = plan?.create.filter((c) => c.guestOf) ?? [];

  return (
    <Screen>
      {dbReady === false ? (
        <Card style={{ borderColor: colors.warn }}>
          <ErrorText>
            The database needs an update first: run supabase/06-second-class-import.sql and supabase/08-vip.sql in Supabase →
            SQL Editor, then come back.
          </ErrorText>
        </Card>
      ) : null}

      <Card>
        <H3>1. Pick the attendee CSV</H3>
        <P small muted>
          The file exported from the ticketing site. Only first name, last name and ticket type are used. Nothing is saved
          until you tap Import on the preview.
        </P>
        <Row style={{ marginTop: 8 }}>
          <Button title={plan ? 'Pick a different file' : 'Choose CSV file'} variant={plan ? 'ghost' : 'primary'} onPress={choose} disabled={dbReady !== true} />
        </Row>
        <ErrorText>{err}</ErrorText>
      </Card>

      {plan ? (
        <>
          <Card>
            <H3>2. Preview</H3>
            <P>
              <B>{plan.tickets}</B> tickets read → <B>{plan.create.length}</B> profiles to create: {racers.length} racers,{' '}
              {specs.length} spectators, {guests.length} guest placeholders.
              {plan.skipped.length ? ` ${plan.skipped.length} already in the app (skipped).` : ''}
            </P>
          </Card>

          {plan.flags.length || plan.unknown.length ? (
            <Card style={{ borderColor: colors.warn }}>
              <Text style={s.warnTitle}>CHECK THESE</Text>
              {plan.flags.map((f, i) => (
                <P key={`f${i}`} small>
                  • <B>{f.name}</B>: {f.why}
                </P>
              ))}
              {plan.unknown.map((u) => (
                <P key={`u${u.line}`} small>
                  • Line {u.line}: ticket type not recognized, not imported — {u.text}
                </P>
              ))}
            </Card>
          ) : null}

          <Section title={`Racers (${racers.length})`} items={racers} />
          <Section title={`Spectators (${specs.length})`} items={specs} />
          <Section title={`Guest placeholders (${guests.length})`} items={guests} note="Extra tickets bought under someone else's name. Rename each one at check-in." />
          {plan.skipped.length ? (
            <Card>
              <H3>Already in the app ({plan.skipped.length})</H3>
              {plan.skipped.map((k, i) => (
                <P key={i} small muted>
                  {k.name} — {k.why}
                </P>
              ))}
            </Card>
          ) : null}

          <Card>
            <H3>3. Import</H3>
            <Row>
              <Button title="Cancel" onPress={() => setPlan(null)} />
              <Button
                title={`Import ${plan.create.length} profiles`}
                variant="primary"
                disabled={busy || !plan.create.length || dbReady !== true}
                onPress={doImport}
              />
            </Row>
          </Card>
        </>
      ) : null}

      {batches.length ? (
        <Card>
          <H3>Past imports</H3>
          {batches.map(([b, info]) => (
            <View key={b} style={s.batch}>
              <P small style={{ flex: 1 }}>
                {fmtTime(info.at)} · {info.n} profiles{info.started ? ` · ${info.started} started` : ''}
              </P>
              <Button title="Undo" small variant="danger" onPress={() => undo(b, info.n, info.started)} />
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function Section({ title, items, note }: { title: string; items: ImportPlan['create']; note?: string }) {
  if (!items.length) return null;
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={{ padding: 14, paddingBottom: 6 }}>
        <H3>{title}</H3>
        {note ? <P small muted>{note}</P> : null}
      </View>
      {items.map((c, i) => (
        <View key={i} style={s.row}>
          <Text style={s.name}>
            {c.fields.firstName} {c.fields.lastName}
            {c.flag ? <Text style={{ color: colors.warn }}> ⚠</Text> : null}
          </Text>
          <Text style={s.sum}>{c.summary}</Text>
        </View>
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  warnTitle: { fontFamily: font.display, fontSize: 18, letterSpacing: 1.5, color: colors.warn, marginBottom: 4 },
  row: { paddingHorizontal: 14, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  name: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  sum: { fontFamily: font.body, fontSize: 13, color: colors.muted, marginTop: 1 },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line },
});
