import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PersonRow } from '@/components/PersonRow';
import { Button, Card, Eyebrow, H1, H2, P, RoleBadge, Screen } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { attentionReason, isCleared } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';
import type { Person } from '@/lib/types';

function Stat({ label, value, of, hero }: { label: string; value: number; of: number; hero?: boolean }) {
  const pct = of ? Math.round((value / of) * 100) : 0;
  return (
    <View style={[s.stat, hero && s.hero]}>
      <Text style={[s.statLabel, hero && { color: colors.brandBright }]}>{label}</Text>
      <Text style={s.statValue}>
        {value}
        <Text style={s.statOf}> / {of}</Text>
      </Text>
      <View style={s.bar}>
        <View style={[s.barFill, { width: `${pct}%` }, hero && { backgroundColor: colors.brandBright }]} />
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
  // Two-tone headline like the event site: "THE MINI" + red "PEV GAMES 2027".
  const words = data.eventName.toUpperCase().split(' ');
  const lead = words.slice(0, Math.floor(words.length / 2)).join(' ');
  const accent = words.slice(Math.floor(words.length / 2)).join(' ');

  return (
    <Screen>
      <View style={{ marginBottom: 16 }}>
        <Eyebrow>
          {CONFIG.event.shortDate} · {CONFIG.event.venue}
        </Eyebrow>
        <H1 accent={accent}>{lead}</H1>
        <P muted>Crew check-in · signed in as {crewName}</P>
      </View>

      <View style={s.stats}>
        <Stat hero label="Racers cleared to race" value={count(racers, isCleared)} of={racers.length} />
        <Stat label="Waivers signed" value={count(people, (p) => p.waiver)} of={people.length} />
        <Stat label="Checked in" value={count(people, (p) => p.checkedInAt)} of={people.length} />
        <Stat label="Everyone cleared" value={count(people, isCleared)} of={people.length} />
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="+ Register" variant="primary" href="/register" style={{ flex: 1 }} />
        <Button title="Find person" href="/people" style={{ flex: 1 }} />
      </View>

      <H2>By group</H2>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <View style={[s.tr, s.th]}>
          {['Group', 'All', 'Waiver', 'In', 'Cleared'].map((h, i) => (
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
                <Text style={[s.cell, { color: colors.ink, fontFamily: font.bold }]}>{count(list, isCleared)}</Text>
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
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  stat: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 2,
    padding: 14,
  },
  hero: { borderColor: colors.brand, backgroundColor: 'rgba(225,6,0,0.1)' },
  statLabel: { fontFamily: font.display, fontSize: 16, letterSpacing: 1.5, color: colors.muted },
  statValue: { fontFamily: font.display, fontSize: 46, lineHeight: 50, color: colors.ink, marginTop: 2 },
  statOf: { fontFamily: font.display, fontSize: 22, color: colors.muted },
  bar: { height: 4, backgroundColor: colors.todoBg, overflow: 'hidden', marginTop: 4 },
  barFill: { height: '100%', backgroundColor: colors.ok },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  th: { backgroundColor: colors.section },
  thText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.8, color: colors.muted },
  first: { flex: 1.6 },
  cell: { flex: 1, textAlign: 'center', fontSize: 16, fontFamily: font.semibold, color: colors.text2 },
  count: {
    backgroundColor: colors.brand,
    color: '#fff',
    fontSize: 16,
    fontFamily: font.display,
    paddingHorizontal: 8,
    paddingTop: 2,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 12,
  },
});
