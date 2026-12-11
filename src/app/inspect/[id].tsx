import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NotFound } from '@/components/NotFound';
import { confirmAsync, goBack, Button, Card, ErrorText, Field, P, Screen, toast } from '@/components/ui';
import { checklistFor, fullName, inspTitle } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors, font } from '@/lib/theme';
import type { Answer, InspectionKind } from '@/lib/types';

const ANSWER_STYLE: Record<Answer, { label: string; color: string }> = {
  pass: { label: 'Pass', color: colors.okSolid },
  fail: { label: 'Fail', color: colors.brand },
  na: { label: 'N/A', color: '#5B5751' },
};

export default function InspectScreen() {
  const { id, kind: rawKind, second: rawSecond } = useLocalSearchParams<{ id: string; kind: string; second?: string }>();
  // second=1: the device of the racer's 2nd race class.
  const second = rawKind === 'device' && rawSecond === '1';
  const store = useStore();
  const { refreshPerson } = store;
  // Load this person's latest record so we never act on stale data.
  useEffect(() => {
    if (id) refreshPerson(String(id));
  }, [id, refreshPerson]);
  const p = store.get(id);
  const kindOk = rawKind === 'device' || rawKind === 'gear';
  // Re-inspection after a FAIL: keep what passed last time; only the failed items need checking again.
  const [prev] = useState(() => {
    const last = !kindOk ? null : second ? p?.secondClass?.deviceCheck : p?.[`${rawKind as InspectionKind}Check`];
    return last && last.result === 'fail' ? last : null;
  });
  const [answers, setAnswers] = useState<Record<string, Answer>>(() => {
    if (!prev) return {};
    return Object.fromEntries(Object.entries(prev.items ?? {}).filter(([, v]) => v !== 'fail')) as Record<string, Answer>;
  });
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');
  const kind: InspectionKind | null = rawKind === 'device' || rawKind === 'gear' ? rawKind : null;
  if (!p || !kind || (second && !p.secondClass)) return <NotFound />;
  const sc = second ? p.secondClass! : null;
  const title = sc ? `${inspTitle(kind)} · ${sc.deviceType || '2nd class'}` : inspTitle(kind);

  const list = checklistFor(kind);
  const done = Object.keys(answers).length;
  const fails = Object.values(answers).filter((v) => v === 'fail').length;
  const complete = done === list.length;
  const device =
    kind !== 'device' ? '' : [sc ? sc.deviceType : p.deviceType, sc ? sc.deviceDesc : p.deviceDesc].filter(Boolean).join(' — ');
  const failedBefore = new Set(prev ? Object.entries(prev.items ?? {}).filter(([, v]) => v === 'fail').map(([k]) => k) : []);
  const recheck = list.filter((i) => failedBefore.has(i.id) || !(prev?.items ?? {})[i.id]).length;

  const left = list.filter((i) => !answers[i.id]);
  // Sets every unanswered item to Pass. Answers already given (including Fail) are left alone.
  const passRemaining = async () => {
    const ok = await confirmAsync(
      `Pass the ${left.length} remaining item${left.length > 1 ? 's' : ''}?`,
      'Only do this if you have physically checked each one. Your name goes on this inspection.',
      'Pass them'
    );
    if (ok) setAnswers((cur) => ({ ...cur, ...Object.fromEntries(left.map((i) => [i.id, 'pass' as Answer])) }));
  };

  const submit = () => {
    const result = fails ? 'fail' : 'pass';
    if (result === 'fail' && !notes.trim()) return setErr('Add a note on what failed so the racer knows what to fix.');
    const check = { result, items: answers, notes: notes.trim(), by: store.crewName, at: new Date().toISOString() } as const;
    if (sc) {
      // Keep the latest copy of the 2nd class (its model may have been edited meanwhile).
      const latest = store.get(id)?.secondClass ?? sc;
      store.update(id, { secondClass: { ...latest, deviceCheck: check } }, `${title}: ${result.toUpperCase()}`);
    } else {
      store.update(id, { [`${kind}Check`]: check }, `${title}: ${result.toUpperCase()}`);
    }
    toast(`${title} ${result === 'pass' ? 'passed' : 'failed'}`);
    goBack({ pathname: '/person/[id]', params: { id } });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <P muted>
        {fullName(p)}
        {p.bib ? ` · #${p.bib}` : ''}
        {device ? ` · ${device}` : ''}
      </P>
      {prev ? (
        <Card style={{ borderColor: colors.warn, marginTop: 8 }}>
          <Text style={s.reLabel}>RE-INSPECTION</Text>
          <P small>
            Failed {prev.by ? `by ${prev.by}` : ''} last time. The items that passed are kept — re-check the {recheck} marked
            “RE-CHECK”. You can still change any answer.
          </P>
          {prev.notes ? <P small muted>Last note: “{prev.notes}”</P> : null}
        </Card>
      ) : null}
      {left.length ? (
        <Button
          title={left.length === list.length ? `Pass all ${left.length} items` : `Pass all remaining (${left.length})`}
          onPress={passRemaining}
          style={{ marginTop: 8 }}
        />
      ) : null}
      <Card style={{ padding: 0, overflow: 'hidden', marginTop: 8 }}>
        {list.map((item, idx) => {
          const a = answers[item.id];
          const opts: Answer[] = item.allowNA ? ['pass', 'fail', 'na'] : ['pass', 'fail'];
          return (
            <View
              key={item.id}
              style={[
                s.item,
                idx > 0 && s.divider,
                failedBefore.has(item.id) && !a && { backgroundColor: 'rgba(251,191,36,0.10)' },
                a === 'fail' && { backgroundColor: colors.badBg },
              ]}
            >
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220 }}>
                {failedBefore.has(item.id) && a !== 'pass' ? <Text style={s.reTag}>RE-CHECK · FAILED LAST TIME</Text> : null}
                <Text style={s.label}>{item.label}</Text>
                {item.hint ? <Text style={s.hint}>{item.hint}</Text> : null}
              </View>
              <View style={s.btns}>
                {opts.map((o) => {
                  const on = a === o;
                  const st = ANSWER_STYLE[o];
                  return (
                    <Pressable
                      key={o}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${item.label}: ${st.label}`}
                      onPress={() => setAnswers((cur) => ({ ...cur, [item.id]: o }))}
                      style={[s.ck, on && { backgroundColor: st.color, borderColor: st.color }]}
                    >
                      <Text style={[s.ckText, on && { color: '#fff' }]}>{st.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </Card>
      <Card>
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="What failed and what needs fixing…" />
        <Text style={{ marginVertical: 6, color: !complete ? colors.muted : fails ? colors.bad : colors.ok, fontFamily: complete ? font.display : font.body, fontSize: complete ? 24 : 15, letterSpacing: complete ? 1.5 : 0 }}>
          {!complete
            ? `${done} of ${list.length} items checked`
            : fails
              ? `Result: FAIL — ${fails} item${fails > 1 ? 's' : ''} failed`
              : 'Result: PASS'}
        </Text>
        <ErrorText>{err}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <Button title="Cancel" onPress={() => goBack({ pathname: '/person/[id]', params: { id } })} style={{ flex: 1 }} />
          <Button title="Submit inspection" variant="primary" disabled={!complete} onPress={submit} style={{ flex: 1.4 }} />
        </View>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  label: { fontFamily: font.display, fontSize: 21, letterSpacing: 1, color: colors.ink },
  reLabel: { fontFamily: font.display, fontSize: 18, letterSpacing: 1.5, color: colors.warn },
  reTag: { fontFamily: font.display, fontSize: 14, letterSpacing: 1.2, color: colors.warn, marginBottom: 2 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 1, fontFamily: font.body },
  btns: { flexDirection: 'row', gap: 6, flexGrow: 1, flexBasis: 200 },
  ck: {
    flex: 1,
    minHeight: 46,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ckText: { fontFamily: font.display, fontSize: 19, letterSpacing: 1.5, color: colors.muted, paddingTop: 2 },
});
