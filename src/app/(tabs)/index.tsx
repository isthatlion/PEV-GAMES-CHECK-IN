import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PersonRow } from '@/components/PersonRow';
import { Button, Card, H1, H2, P, RoleBadge, Screen } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { attentionReason, isCleared } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';
import type { Person } from '@/lib/types';

function Stat({ label, value, of, hero }: { label: string; value: number; of: number; hero?: boolean }) {
  const pct = of ? Math.round((value / of) * 100) : 0;
  return (
    <View style={[s.stat, hero && { backgroundColor: colors.ink }]}>
      <Text style={[s.statLabel, hero && { color: '#9CA3AF' }]}>{label}</Text>
      <Text style={[s.statValue, hero && { color: '#fff' }]}>
        {value}
        <Text style={[s.statOf, hero && { color: '#9CA3AF' }]}> / {of}</Text>
      </Text>
      <View style={[s.bar, hero && { backgroundColor: '#374151' }]}>
        <View style={[s.barFill, { width: `${pct}%` }, hero && { backgroundColor: colors.brand }]} />
      </View>
    </View>
  );
}

export default function Dashboard() {
  const { data, crewName } = useStore();
  const people = data.people;
  const racers = people.filter((p) => p.role === 'racer');
  const count = (list: Person[], f: (p: Person) => unknown) => list.filter(f).length;
  const attention = people.map((p) => ({ p, why: attentionReason(p) })).filter((x) => x.why);

  return (
    <Screen>
      <View style={{ marginBottom: 14 }}>
        <H1>{data.eventName}</H1>
        <P muted>Signed in as {crewName}</P>
      </View>

      <View style={s.stats}>
        <Stat hero label="Racers cleared to race" value={count(racers, isCleared)} of={racers.length} />
        <Stat label="Waivers signed" value={count(people, (p) => p.waiver)} of={people.length} />
        <Stat label="Checked in" value={count(people, (p) => p.checkedInAt)} of={people.length} />
        <Stat label="Everyone cleared" value={count(people, isCleared)} of={people.length} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="+ Register person" variant="primary" href="/register" style={{ flex: 1 }} />
        <Button title="Find person" href="/people" style={{ flex: 1 }} />
      </View>

      <H2>By group</H2>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <View style={[s.tr, s.th]}>
          {['Group', 'Total', 'Waiver', 'In', 'Cleared'].map((h, i) => (
            <Text key={h} style={[s.thText, i === 0 ? s.first : s.cell]}>
              {h.toUpperCase()}
            </Text>
          ))}
        </View>
        {CONFIG.roles.map((r) => {
          const list = people.filter((p) => p.role === r.id);
          return (
            <Link key={r.id} href={{ pathname: '/people', params: { role: r.id } }} asChild>
              <Pressable style={s.tr}>
                <View style={s.first}>
                  <RoleBadge role={r.id} />
                </View>
                <Text style={s.cell}>{list.length}</Text>
                <Text style={s.cell}>{count(list, (p) => p.waiver)}</Text>
                <Text style={s.cell}>{count(list, (p) => p.checkedInAt)}</Text>
                <Text style={[s.cell, { fontWeight: '800' }]}>{count(list, isCleared)}</Text>
              </Pressable>
            </Link>
          );
        })}
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <H2>Needs attention</H2>
        {attention.length ? <Text style={s.count}>{attention.length}</Text> : null}
      </View>
      {attention.length ? (
        attention.map(({ p, why }) => <PersonRow key={p.id} p={p} reason={why!} />)
      ) : (
        <Card>
          <P muted style={{ textAlign: 'center' }}>
            All clear — nothing needs attention.
          </P>
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  stat: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  statLabel: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  statValue: { fontSize: 30, fontWeight: '800', color: colors.ink, marginVertical: 4 },
  statOf: { fontSize: 16, color: colors.muted, fontWeight: '600' },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.todoBg, overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%', backgroundColor: colors.ok },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  th: { backgroundColor: '#FAFAFA' },
  thText: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  first: { flex: 1.6 },
  cell: { flex: 1, textAlign: 'center', fontSize: 15, color: colors.ink },
  count: {
    backgroundColor: colors.bad,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 12,
  },
});
