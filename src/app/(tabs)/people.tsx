import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { PersonRow } from '@/components/PersonRow';
import { Button, Card, Chip, P } from '@/components/ui';
import { CONFIG } from '@/lib/config';
import { fullName, isCleared } from '@/lib/logic';
import { useStore } from '@/lib/store';
import { colors, font, maxWidth } from '@/lib/theme';

type Status = 'all' | 'pending' | 'cleared' | 'vip';

export default function People() {
  const { data } = useStore();
  const params = useLocalSearchParams<{ role?: string }>();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<string>(params.role || 'all');
  const [status, setStatus] = useState<Status>('all');

  // The dashboard's group table links here with ?role=… — apply it whenever it changes.
  const [seenRole, setSeenRole] = useState(params.role);
  if (params.role !== seenRole) {
    setSeenRole(params.role);
    if (params.role) setRole(params.role);
  }

  const clearFilters = useCallback(() => {
    setQ('');
    setRole('all');
    setStatus('all');
  }, []);
  // Leaving this page puts every filter back to its default (and drops the dashboard's ?role=).
  useFocusEffect(
    useCallback(
      () => () => {
        clearFilters();
        router.setParams({ role: undefined });
      },
      [clearFilters]
    )
  );
  const filtered = q.trim() !== '' || role !== 'all' || status !== 'all';

  const all = data.people;
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all
      .filter((p) => role === 'all' || p.role === role)
      .filter((p) => status === 'all' || (status === 'vip' ? !!p.vip : (status === 'cleared') === isCleared(p)))
      .filter(
        (p) =>
          !term ||
          [fullName(p), p.bib, p.phone, p.email, p.deviceType, p.deviceDesc, p.secondClass?.deviceType, p.secondClass?.deviceDesc, p.notes, p.vip ? `vip ${p.vip.greetWith} ${p.vip.note}` : ''].some((v) => String(v || '').toLowerCase().includes(term))
      )
      .sort(
        (a, b) =>
          (a.lastName || '').localeCompare(b.lastName || '') || (a.firstName || '').localeCompare(b.firstName || '')
      );
  }, [all, q, role, status]);

  const header = (
    <View>
      <TextInput
        style={s.search}
        value={q}
        onChangeText={setQ}
        placeholder={CONFIG.collectContactInfo ? 'Search name, bib #, phone, device…' : 'Search name, bib #, device…'}
        placeholderTextColor={colors.placeholder}
        keyboardAppearance="dark"
        selectionColor={colors.brandBright}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label={`Everyone ${all.length}`} on={role === 'all'} onPress={() => setRole('all')} />
        {CONFIG.roles.map((r) => (
          <Chip
            key={r.id}
            label={`${r.plural} ${all.filter((p) => p.role === r.id).length}`}
            on={role === r.id}
            onPress={() => setRole(r.id)}
          />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        <Chip label="Any status" on={status === 'all'} onPress={() => setStatus('all')} />
        <Chip label="Not cleared" on={status === 'pending'} onPress={() => setStatus('pending')} />
        <Chip label="Cleared" on={status === 'cleared'} onPress={() => setStatus('cleared')} />
        <Chip label={`VIP ${all.filter((p) => p.vip).length}`} on={status === 'vip'} onPress={() => setStatus('vip')} />
      </ScrollView>
      {filtered ? (
        <View style={s.clearRow}>
          <P small muted>
            Showing {list.length} of {all.length}
          </P>
          <Button small title="✕ Clear filters" onPress={clearFilters} />
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={s.content}
      data={list}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PersonRow p={item} />}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <P muted>{all.length ? 'No one matches.' : 'No one registered yet.'}</P>
          <Button title="+ Register person" variant="primary" href="/register" />
        </Card>
      }
    />
  );
}

const s = StyleSheet.create({
  content: { padding: 14, paddingBottom: 40, width: '100%', maxWidth, alignSelf: 'center' },
  search: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 2,
    fontFamily: font.medium,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    backgroundColor: colors.field,
    color: colors.ink,
    marginBottom: 10,
  },
  chips: { gap: 6, paddingBottom: 8 },
  clearRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
});
