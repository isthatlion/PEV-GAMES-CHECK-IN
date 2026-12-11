import { useState } from 'react';
import { View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { colors } from '@/lib/theme';
import { blankPerson, secondClassChoices } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { Person, PersonFields, Role } from '@/lib/types';
import { Button, Card, Checkbox, ErrorText, Field, H3, Label, P, RequiredNote, Segmented, Select } from './ui';

const OTHER = 'Other (type it in)';

const sameSecond = (a?: PersonFields['secondClass'], b?: PersonFields['secondClass']) =>
  (!a && !b) || (!!a && !!b && a.deviceType === b.deviceType && a.deviceDesc === b.deviceDesc);

/** Make / model: a dropdown of the admin's list for this class plus "Other", or a plain box if there's no list. */
function ModelPicker({ models, value, onChange }: { models: string[]; value: string; onChange: (v: string) => void }) {
  const [other, setOther] = useState(() => !!value && !models.includes(value));
  if (!models.length)
    return <Field label="Make / model / size" value={value} onChangeText={onChange} placeholder="e.g. Onewheel GT · Begode Mten5 11″ · 33″ deck" />;
  return (
    <>
      <Label>Make / model</Label>
      <Select
        value={other ? OTHER : models.includes(value) ? value : ''}
        options={[...models, OTHER]}
        placeholder="Pick the model…"
        onChange={(v) => {
          setOther(v === OTHER);
          onChange(v === OTHER ? (models.includes(value) ? '' : value) : v);
        }}
      />
      {other ? <Field label="Other — type the make / model / size" value={value} onChangeText={onChange} autoFocus /> : null}
    </>
  );
}

type Props = {
  existing?: Person;
  onSaved: (id: string) => void;
  onCancel: () => void;
};

/** The fields this form edits. Everything else on a person is changed by its own screen. */
const FORM_FIELDS = [
  'role', 'firstName', 'lastName', 'phone', 'email', 'isMinor', 'guardianName', 'guardianPhone',
  'emergencyName', 'emergencyPhone', 'bib', 'deviceType', 'deviceDesc', 'notes', 'secondClass',
] as const satisfies readonly (keyof PersonFields)[];

export function PersonForm({ existing, onSaved, onCancel }: Props) {
  const store = useStore();
  const [f, setF] = useState<PersonFields>(() => {
    if (!existing) return blankPerson();
    const { id, createdAt, log, ...rest } = existing;
    return { ...blankPerson(existing.role), ...rest };
  });
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [err, setErr] = useState('');

  const racer = f.role === 'racer';
  const models = store.data.deviceModels?.[f.deviceType] ?? [];
  const sc = f.secondClass ?? null;
  const setSecond = (changes: Partial<NonNullable<PersonFields['secondClass']>> | null) =>
    setF((cur) => ({
      ...cur,
      secondClass: changes === null ? null : { deviceType: '', deviceDesc: '', ...(cur.secondClass ?? {}), ...changes },
    }));
  const set = (k: keyof PersonFields) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));
  const bad = (k: string) => invalid.has(k);

  const submit = () => {
    const required: (keyof PersonFields)[] = ['firstName', 'lastName'];
    if (racer) required.push('emergencyName', 'bib', 'deviceType');
    if (racer && CONFIG.collectContactInfo) required.push('emergencyPhone');
    if (f.isMinor) required.push('guardianName');
    const missing = required.filter((k) => !String(f[k] ?? '').trim());
    setInvalid(new Set(missing));
    if (missing.length) return setErr('Please fill in the highlighted fields.');

    const clean = Object.fromEntries(
      Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])
    ) as PersonFields;
    if (!clean.isMinor) clean.guardianName = clean.guardianPhone = '';
    if (!CONFIG.collectContactInfo) clean.phone = clean.email = clean.guardianPhone = clean.emergencyPhone = '';
    if (clean.role !== 'racer') clean.bib = clean.deviceType = clean.deviceDesc = '';
    if (clean.role !== 'racer' && clean.secondClass) clean.secondClass = null;
    if (clean.secondClass) {
      if (clean.secondClass.deviceType && clean.secondClass.deviceType === clean.deviceType) {
        setInvalid(new Set(['secondClass']));
        return setErr('The second race class must be different from the first.');
      }
      clean.secondClass = { ...clean.secondClass, deviceDesc: clean.secondClass.deviceDesc.trim() };
    }
    // Bibs are numbers only; "007" and "7" are the same bib.
    if (clean.bib && !/^[0-9]+$/.test(clean.bib)) {
      setInvalid(new Set(['bib']));
      return setErr('Bib number can only contain digits.');
    }
    if (clean.bib) clean.bib = String(Number(clean.bib));
    if (clean.bib && store.data.people.some((o) => o.id !== existing?.id && o.role === 'racer' && o.bib === clean.bib)) {
      setInvalid(new Set(['bib']));
      return setErr(`Bib #${clean.bib} is already taken.`);
    }
    setErr('');
    if (existing) {
      // Send ONLY the form fields this person actually changed. Never send waiver, check-in or
      // inspections from here: this phone's copy may be out of date and would undo other crew's work.
      const changes: Partial<PersonFields> = {};
      for (const k of FORM_FIELDS)
        if (k === 'secondClass' ? !sameSecond(clean.secondClass, existing.secondClass) : clean[k] !== existing[k])
          (changes as Record<string, unknown>)[k] = clean[k];
      // Keep the 2nd device's inspection from the latest copy: only class and model are edited here.
      if (changes.secondClass) {
        const latest = store.get(existing.id)?.secondClass;
        const sameClass = latest?.deviceType === changes.secondClass.deviceType;
        changes.secondClass = { ...changes.secondClass, deviceCheck: sameClass ? latest?.deviceCheck ?? null : null };
      }
      if (Object.keys(changes).length) store.update(existing.id, changes, 'Edited details');
      onSaved(existing.id);
    } else {
      onSaved(store.add(clean).id);
      setF(blankPerson(clean.role));
      setInvalid(new Set());
    }
  };

  const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, columnGap: 12 };

  return (
    <Card>
      <Segmented<Role>
        options={CONFIG.roles.map((r) => ({ value: r.id, label: r.label }))}
        value={f.role}
        onChange={(role) => setF((cur) => ({ ...cur, role }))}
      />
      <RequiredNote />
      <View style={row}>
        <Field half required label="First name" value={f.firstName} onChangeText={set('firstName')} invalid={bad('firstName')} autoCapitalize="words" />
        <Field half required label="Last name" value={f.lastName} onChangeText={set('lastName')} invalid={bad('lastName')} autoCapitalize="words" />
      </View>
      {CONFIG.collectContactInfo ? (
        <View style={row}>
          <Field half label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          <Field half label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
        </View>
      ) : null}

      <Checkbox
        checked={f.isMinor}
        onChange={(isMinor) => setF((cur) => ({ ...cur, isMinor }))}
        label="Under 18 — a parent or guardian must sign the waiver"
      />
      {f.isMinor ? (
        <View style={row}>
          <Field half required label="Parent / guardian name" value={f.guardianName} onChangeText={set('guardianName')} invalid={bad('guardianName')} autoCapitalize="words" />
          {CONFIG.collectContactInfo ? (
            <Field half label="Parent / guardian phone" value={f.guardianPhone} onChangeText={set('guardianPhone')} keyboardType="phone-pad" />
          ) : null}
        </View>
      ) : null}

      <H3>Emergency contact{racer ? '' : ' (optional)'}</H3>
      <View style={row}>
        <Field half required={racer} label="Name" value={f.emergencyName} onChangeText={set('emergencyName')} invalid={bad('emergencyName')} autoCapitalize="words" />
        {CONFIG.collectContactInfo ? (
          <Field half required={racer} label="Phone" value={f.emergencyPhone} onChangeText={set('emergencyPhone')} invalid={bad('emergencyPhone')} keyboardType="phone-pad" />
        ) : null}
      </View>

      {racer ? (
        <>
          <H3>Race info</H3>
          <Field
            required
            label="Bib / race number"
            value={f.bib}
            onChangeText={(t) => set('bib')(t.replace(/[^0-9]/g, '').slice(0, 5))}
            invalid={bad('bib')}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={5}
          />
          <Label required>Race class</Label>
          <View style={bad('deviceType') ? { borderWidth: 1, borderColor: colors.bad, borderRadius: 2, padding: 4, marginBottom: 8 } : undefined}>
            <Segmented
              options={CONFIG.deviceTypes.map((t) => ({ value: t, label: t }))}
              value={f.deviceType}
              onChange={(t) => {
                // A model picked from the old class's list doesn't belong to the new class.
                setF((cur) => ({ ...cur, deviceType: t, deviceDesc: models.includes(cur.deviceDesc) ? '' : cur.deviceDesc }));
              }}
            />
          </View>
          {CONFIG.classRules[f.deviceType] ? (
            <P small muted style={{ marginTop: -8, marginBottom: 10 }}>
              {CONFIG.classRules[f.deviceType]}
            </P>
          ) : null}
          <ModelPicker key={`m1-${f.deviceType}`} models={models} value={f.deviceDesc} onChange={set('deviceDesc')} />

          <Checkbox
            checked={!!sc}
            onChange={(on) => setSecond(on ? {} : null)}
            label="Also racing a second class (Secondary PEV Race ticket)"
          />
          {sc ? (
            <View style={{ borderLeftWidth: 3, borderLeftColor: colors.lineStrong, paddingLeft: 12, marginBottom: 8 }}>
              <Label>Second race class</Label>
              <View style={bad('secondClass') ? { borderWidth: 1, borderColor: colors.bad, borderRadius: 2, padding: 4, marginBottom: 8 } : undefined}>
                <Segmented
                  options={secondClassChoices(f).map((t) => ({ value: t, label: t }))}
                  value={sc.deviceType}
                  onChange={(t) => setSecond({ deviceType: t, deviceDesc: '' })}
                />
              </View>
              {!sc.deviceType ? (
                <P small muted style={{ marginTop: -8, marginBottom: 10 }}>
                  Not confirmed yet — pick it when the racer tells you.
                </P>
              ) : (
                <ModelPicker
                  key={`m2-${sc.deviceType}`}
                  models={store.data.deviceModels?.[sc.deviceType] ?? []}
                  value={sc.deviceDesc}
                  onChange={(v) => setSecond({ deviceDesc: v })}
                />
              )}
            </View>
          ) : null}
        </>
      ) : null}

      <Field label="Notes" value={f.notes} onChangeText={set('notes')} multiline />
      <ErrorText>{err}</ErrorText>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <Button title="Cancel" onPress={onCancel} style={{ flex: 1 }} />
        <Button title={existing ? 'Save changes' : 'Register'} variant="primary" onPress={submit} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}
