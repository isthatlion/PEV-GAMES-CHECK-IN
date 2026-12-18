import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { NotFound } from '@/components/NotFound';
import { SignatureView } from '@/components/SignaturePad';
import { B, Badge, Bib, Button, Card, H3, P, RoleBadge, Row, Screen, StepPills, confirmAsync, goBack, notify, stateColors, toast } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { checklistFor, fmtTime, fullName, inspTitle, isCleared, secondClassChoices, stepState, steps, vipGreeter, type StepState } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';
import type { InspectionKind, Person } from '@/lib/types';

const STATE_LABEL: Record<StepState, string> = { done: 'Done', todo: 'To do', fail: 'Failed' };

function StepCard({ title, state, children }: { title: string; state: StepState; children: ReactNode }) {
  const c = stateColors[state];
  return (
    <Card style={[s.step, { borderLeftColor: state === 'todo' ? colors.line : c.fg }]}>
      <View style={s.stepHead}>
        <H3>{title}</H3>
        <Text style={[s.status, { backgroundColor: c.bg, color: c.fg }]}>{STATE_LABEL[state]}</Text>
      </View>
      {children}
    </Card>
  );
}

function VipBanner({ p, onGreeted, onUndo }: { p: Person; onGreeted: () => void; onUndo: () => void }) {
  const v = p.vip!;
  const who = v.greetWith || 'a staff member (not picked yet — edit details to choose)';
  return (
    <View style={[s.vip, v.greetedAt ? { borderColor: colors.line } : null]}>
      <Text style={s.vipTitle}>{v.greetedAt ? 'VIP · GREETED' : p.checkedInAt ? 'VIP HAS ARRIVED' : 'VIP GUEST'}</Text>
      {v.greetedAt ? (
        <P>
          Brought to {v.greetWith || 'staff'} · marked by {v.greetedBy} · {fmtTime(v.greetedAt)}
        </P>
      ) : (
        <Text style={s.vipText}>
          {p.checkedInAt ? 'Take them to ' : 'When they arrive, take them to '}
          <Text style={{ fontFamily: font.bold }}>{who}</Text> for a hello.
        </Text>
      )}
      {v.note ? <P muted>{v.note}</P> : null}
      {p.checkedInAt ? (
        <Row style={{ marginTop: 6 }}>
          {v.greetedAt ? (
            <Button small variant="ghost" title="Undo greeted" onPress={onUndo} />
          ) : (
            <Button small variant="primary" title="Greeted ✓" onPress={onGreeted} />
          )}
        </Row>
      ) : null}
    </View>
  );
}

function Tel({ n }: { n?: string }) {
  if (!n) return <Text style={s.dd}>—</Text>;
  return (
    <Text style={[s.dd, s.link]} onPress={() => Linking.openURL(`tel:${n.replace(/[^\d+]/g, '')}`)}>
      {n}
    </Text>
  );
}

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const { refreshPerson } = store;
  // Load this person's latest record so we never act on stale data.
  useEffect(() => {
    if (id) refreshPerson(String(id));
  }, [id, refreshPerson]);
  const p = store.get(id);
  if (!p) return <NotFound />;

  const name = fullName(p);
  const cleared = isCleared(p);
  const crew = store.crewName;
  const blocked = CONFIG.requireWaiverBeforeCheckin && !p.waiver;

  const act = {
    checkin: () => {
      store.update(id, { checkedInAt: new Date().toISOString(), checkedInBy: crew }, 'Checked in');
      toast(`${name} checked in`);
      if (p.vip && !p.vip.greetedAt)
        notify(`VIP: take ${name} to ${vipGreeter(p)}`, 'Bring them over for a hello first, then tap "Greeted" on their profile.');
    },
    greeted: () => {
      const latest = store.get(id)?.vip ?? p.vip;
      if (!latest) return;
      store.update(id, { vip: { ...latest, greetedAt: new Date().toISOString(), greetedBy: crew } }, `VIP greeted by ${latest.greetWith || 'staff'}`);
      toast(`${name} marked as greeted`);
    },
    undoGreeted: async () => {
      const latest = store.get(id)?.vip ?? p.vip;
      if (latest && (await confirmAsync(`Undo "greeted" for ${name}?`, '', 'Undo')))
        store.update(id, { vip: { ...latest, greetedAt: null, greetedBy: null } }, 'VIP greeting undone');
    },
    undoCheckin: async () => {
      if (await confirmAsync(`Undo check-in for ${name}?`, '', 'Undo'))
        store.update(id, { checkedInAt: null, checkedInBy: null }, 'Check-in undone');
    },
    paperWaiver: async () => {
      if (await confirmAsync('Paper waiver on file?', `Confirm a signed paper waiver for ${name} is on file.`, 'Confirm'))
        store.update(
          id,
          { waiver: { type: 'paper', signedAt: new Date().toISOString(), recordedBy: crew, signerName: name, version: CONFIG.waiverVersion } },
          'Paper waiver recorded'
        );
    },
    voidWaiver: async () => {
      if (await confirmAsync(`Void ${name}'s waiver?`, 'They will need to sign again.', 'Void'))
        store.update(id, { waiver: null }, 'Waiver voided');
    },
    remove: async () => {
      if (await confirmAsync(`Delete ${name}?`, "This removes all their records and can't be undone.", 'Delete')) {
        store.remove(id);
        toast(`${name} deleted`);
        goBack('/people');
      }
    },
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: name }} />
      <Card style={{ gap: 12 }}>
        <View>
          <Text style={s.name}>{name}</Text>
          <Row style={{ marginTop: 4 }}>
            <RoleBadge role={p.role} />
            <Bib bib={p.bib} />
            {p.isMinor ? <Badge label="MINOR" bg="#FEF3C7" fg="#92400E" /> : null}
            {p.vip ? <Badge label="VIP" bg={colors.vip} fg="#1A1400" /> : null}
          </Row>
        </View>
        {p.vip ? <VipBanner p={p} onGreeted={act.greeted} onUndo={act.undoGreeted} /> : null}
        <View style={[s.banner, cleared ? { backgroundColor: colors.okSolid, borderColor: colors.ok } : { backgroundColor: colors.badBg, borderColor: colors.brand }]}>
          <Text style={[s.bannerText, { color: cleared ? '#fff' : colors.bad }]}>
            {cleared ? (p.role === 'racer' ? '✓ CLEARED TO RACE' : '✓ CLEARED') : 'NOT CLEARED'}
          </Text>
        </View>
        <StepPills steps={steps(p)} />
      </Card>

      <View style={s.grid}>
        <View style={s.col}>
          <WaiverCard p={p} onPaper={act.paperWaiver} onVoid={act.voidWaiver} />
        </View>
        <View style={s.col}>
          <StepCard title="Check-in" state={p.checkedInAt ? 'done' : 'todo'}>
            {p.checkedInAt ? (
              <>
                <P>Checked in by {p.checkedInBy} · {fmtTime(p.checkedInAt)}</P>
                <Row style={{ marginTop: 8 }}>
                  <Button title="Undo check-in" variant="ghost" small onPress={act.undoCheckin} />
                </Row>
              </>
            ) : (
              <>
                <P muted>{blocked ? 'Waiver must be signed before check-in.' : 'Not checked in yet.'}</P>
                <Row style={{ marginTop: 8 }}>
                  <Button title="Check in now" variant="primary" disabled={blocked} onPress={act.checkin} />
                </Row>
              </>
            )}
          </StepCard>
        </View>
        {p.role === 'racer' ? (
          <>
            <View style={s.col}>
              <InspectionCard p={p} kind="device" />
            </View>
            {p.secondClass ? (
              <View style={s.col}>
                <InspectionCard p={p} kind="device" second />
              </View>
            ) : null}
            <View style={s.col}>
              <InspectionCard p={p} kind="gear" />
            </View>
          </>
        ) : null}
      </View>

      <Card>
        <View style={s.stepHead}>
          <H3>Details</H3>
          <Button title="Edit" small href={{ pathname: '/edit/[id]', params: { id } }} />
        </View>
        {CONFIG.collectContactInfo ? (
          <>
            <Info label="Phone"><Tel n={p.phone} /></Info>
            <Info label="Email"><Text style={s.dd}>{p.email || '—'}</Text></Info>
          </>
        ) : null}
        <Info label="Emergency">
          <Text style={s.dd}>{p.emergencyName || '—'} </Text>
          {CONFIG.collectContactInfo ? <Tel n={p.emergencyPhone} /> : null}
        </Info>
        {p.isMinor ? (
          <Info label="Guardian">
            <Text style={s.dd}>{p.guardianName} </Text>
            {CONFIG.collectContactInfo ? <Tel n={p.guardianPhone} /> : null}
          </Info>
        ) : null}
        {p.notes ? <Info label="Notes"><Text style={s.dd}>{p.notes}</Text></Info> : null}
        <Info label="Registered"><Text style={s.dd}>{fmtTime(p.createdAt)}</Text></Info>
      </Card>

      <Card>
        <H3>Activity</H3>
        {[...(p.log || [])].reverse().map((l, i) => (
          <View key={i} style={s.log}>
            <Text style={{ fontSize: 15, color: colors.ink, fontFamily: font.medium }}>{l.action}</Text>
            <Text style={{ fontSize: 13, color: colors.muted }}>{l.by} · {fmtTime(l.at)}</Text>
          </View>
        ))}
      </Card>
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        {store.isAdmin ? <Button title="Delete person" variant="danger" small onPress={act.remove} /> : null}
      </View>
    </Screen>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.info}>
      <Text style={s.dt}>{label}</Text>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>{children}</View>
    </View>
  );
}

function WaiverCard({ p, onPaper, onVoid }: { p: Person; onPaper: () => void; onVoid: () => void }) {
  const w = p.waiver;
  return (
    <StepCard title="Waiver" state={w ? 'done' : 'todo'}>
      {!w ? (
        <>
          <P muted>Not signed yet.{p.isMinor ? ' Parent or guardian must sign.' : ''}</P>
          <Row style={{ marginTop: 8 }}>
            <Button title="Sign waiver on this device" variant="primary" href={{ pathname: '/waiver/[id]', params: { id: p.id } }} />
            <Button title="Paper waiver on file" onPress={onPaper} />
          </Row>
        </>
      ) : w.type === 'paper' ? (
        <>
          <P>Paper waiver on file — recorded by {w.recordedBy} · {fmtTime(w.signedAt)}</P>
          <Row style={{ marginTop: 8 }}>
            <Button title="Void waiver" variant="ghost" small onPress={onVoid} />
          </Row>
        </>
      ) : (
        <>
          <P>
            Signed by <B>{w.signerName}</B>
            {w.signerIsGuardian ? ' (parent/guardian)' : ''} · {fmtTime(w.signedAt)}
          </P>
          <P muted small>Witnessed by {w.witnessedBy} · version {w.version}</P>
          <SignatureView signature={w.signature} />
          <Row style={{ marginTop: 8 }}>
            <Button title="Void waiver" variant="ghost" small onPress={onVoid} />
          </Row>
        </>
      )}
    </StepCard>
  );
}

function InspectionCard({ p, kind, second }: { p: Person; kind: InspectionKind; second?: boolean }) {
  const store = useStore();
  const sc = second ? p.secondClass ?? null : null;
  const c = sc ? sc.deviceCheck : kind === 'device' ? p.deviceCheck : p.gearCheck;
  const failed = c ? checklistFor(kind).filter((i) => c.items?.[i.id] === 'fail') : [];
  const href = { pathname: '/inspect/[id]' as const, params: second ? { id: p.id, kind, second: '1' } : { id: p.id, kind } };
  const type = sc ? sc.deviceType : p.deviceType;
  const desc = sc ? sc.deviceDesc : p.deviceDesc;
  const title =
    kind === 'device' && p.secondClass ? `${inspTitle(kind)} · ${sc ? sc.deviceType || '2nd class' : p.deviceType || '1st class'}` : inspTitle(kind);
  // A 2nd class from a "Secondary PEV" ticket may not say which class: crew confirms it before inspecting.
  const unconfirmed = !!sc && !sc.deviceType;
  const confirmClass = (t: string) => {
    const latest = store.get(p.id)?.secondClass ?? sc!;
    store.update(p.id, { secondClass: { ...latest, deviceType: t } }, `2nd race class confirmed: ${t}`);
    toast(`2nd class set to ${t}`);
  };
  return (
    <StepCard title={title} state={stepState(c)}>
      {kind === 'device' && !unconfirmed && (type || desc) ? <P small>{[type, desc].filter(Boolean).join(' — ')}</P> : null}
      {unconfirmed ? (
        <>
          <P>Second race class not confirmed. Ask the racer which one, then tap it:</P>
          <Row style={{ marginTop: 8 }}>
            {secondClassChoices(p).map((t) => (
              <Button key={t} title={t} variant="primary" onPress={() => confirmClass(t)} />
            ))}
          </Row>
        </>
      ) : !c ? (
        <>
          <P muted>Not inspected yet.</P>
          <Row style={{ marginTop: 8 }}>
            <Button title="Start inspection" variant="primary" href={href} />
          </Row>
        </>
      ) : (
        <>
          <P>
            <Text style={{ fontFamily: font.bold, color: c.result === 'pass' ? colors.ok : colors.bad }}>
              {c.result === 'pass' ? 'PASSED' : 'FAILED'}
            </Text>{' '}
            · {c.by} · {fmtTime(c.at)}
          </P>
          {failed.map((i) => (
            <Text key={i.id} style={{ color: colors.bad, fontFamily: font.semibold, marginLeft: 6 }}>• {i.label}</Text>
          ))}
          {c.notes ? <Text style={s.note}>{c.notes}</Text> : null}
          <Row style={{ marginTop: 8 }}>
            <Button
              title="Re-inspect"
              variant={c.result === 'fail' ? 'primary' : 'ghost'}
              small={c.result !== 'fail'}
              href={href}
            />
          </Row>
        </>
      )}
    </StepCard>
  );
}

const s = StyleSheet.create({
  vip: { borderWidth: 2, borderColor: colors.vip, backgroundColor: colors.vipBg, borderRadius: 2, padding: 12, gap: 4 },
  vipTitle: { fontFamily: font.display, fontSize: 22, letterSpacing: 1, color: colors.vip },
  vipText: { fontFamily: font.body, fontSize: 16, color: colors.ink },
  name: { fontFamily: font.display, fontSize: 38, lineHeight: 40, letterSpacing: 1, color: colors.ink },
  banner: { borderRadius: 2, padding: 12, alignItems: 'center', borderWidth: 1 },
  bannerText: { fontFamily: font.display, fontSize: 26, letterSpacing: 3, paddingTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  col: { flexGrow: 1, flexBasis: 340 },
  step: { borderLeftWidth: 5 },
  stepHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  status: { fontFamily: font.display, fontSize: 15, letterSpacing: 1.2, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 2, borderRadius: 2, overflow: 'hidden' },
  note: { backgroundColor: colors.noteBg, borderLeftWidth: 3, borderLeftColor: colors.warn, padding: 8, marginTop: 6, fontSize: 14, color: colors.ink, fontFamily: font.body },
  info: { flexDirection: 'row', gap: 12, paddingVertical: 6 },
  dt: { width: 92, color: colors.muted, fontFamily: font.display, letterSpacing: 1.2, fontSize: 16 },
  dd: { fontSize: 15, color: colors.ink, fontFamily: font.body },
  link: { color: colors.brandInk, textDecorationLine: 'underline' },
  log: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
});
