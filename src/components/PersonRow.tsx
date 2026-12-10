import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fullName, isCleared, steps } from '@/lib/logic';
import { colors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { Bib, RoleBadge, StepPills } from './ui';

export function PersonRow({ p, reason }: { p: Person; reason?: string }) {
  return (
    <Link href={{ pathname: '/person/[id]', params: { id: p.id } }} asChild>
      <Pressable style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
        <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 160 }}>
          <View style={s.line}>
            <Text style={s.name}>{fullName(p)}</Text>
            <Bib bib={p.bib} />
          </View>
          <View style={[s.line, { marginTop: 4 }]}>
            <RoleBadge role={p.role} />
            {reason ? <Text style={s.warn}>{reason}</Text> : isCleared(p) ? <Text style={s.ok}>Cleared</Text> : null}
          </View>
        </View>
        {reason ? <Text style={s.chev}>›</Text> : <StepPills steps={steps(p)} />}
      </Pressable>
    </Link>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontWeight: '700', fontSize: 16, color: colors.ink },
  ok: { color: colors.ok, fontWeight: '700', fontSize: 13 },
  warn: { color: colors.warn, fontWeight: '700', fontSize: 13 },
  chev: { color: colors.muted, fontSize: 24 },
});
