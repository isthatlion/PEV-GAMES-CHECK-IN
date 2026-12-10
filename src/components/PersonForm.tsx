import { useState } from 'react';
import { View } from 'react-native';
import { CONFIG } from '@/lib/config';
import { colors } from '@/lib/theme';
import { blankPerson } from '@/lib/logic';
import { useStore } from '@/lib/store';
import type { Person, PersonFields, Role } from '@/lib/types';
import { Button, Card, Checkbox, ErrorText, Field, H3, Label, P, RequiredNote, Segmented, Select } from './ui';

const OTHER = 'Other (type it in)';

type Props = {
  existing?: Person;
  onSaved: (id: string) => void;
  onCancel: () => void;
};

/** The fields this form edits. Everything else on a person is changed by its own screen. */
const FORM_FIELDS = [
  'role', 'firstName', 'lastName', 'phone', 'email', 'isMinor', 'guardianName', 'guardianPhone',
  'emergencyName', 'emergencyPhone', 'bib', 'deviceType', 'deviceDesc', 'notes',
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
  // Device model dropdown: the lists admins keep in Settings → Device models, plus "Other".
  const models = store.data.deviceModels?.[f.deviceType] ?? [];
  const [other, setOther] = useState(() => !!f.deviceDesc && !models.includes(f.deviceDesc));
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
      for (const k of FORM_FIELDS) if (clean[k] !== existing[k]) (changes as Record<string, unknown>)[k] = clean[k];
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
          {models.length ? (
            <>
              <Label>Make / model</Label>
              <Select
                value={other ? OTHER : models.includes(f.deviceDesc) ? f.deviceDesc : ''}
                options={[...models, OTHER]}
                placeholder="Pick the model…"
                onChange={(v) => {
                  setOther(v === OTHER);
                  setF((cur) => ({ ...cur, deviceDesc: v === OTHER ? (models.includes(cur.deviceDesc) ? '' : cur.deviceDesc) : v }));
                }}
              />
              {other ? (
                <Field label="Other — type the make / model / size" value={f.deviceDesc} onChangeText={set('deviceDesc')} autoFocus />
              ) : null}
            </>
          ) : (
            <Field label="Make / model / size" value={f.deviceDesc} onChangeText={set('deviceDesc')} placeholder="e.g. Onewheel GT · Begode Mten5 11″ · 33″ deck" />
          )}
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
