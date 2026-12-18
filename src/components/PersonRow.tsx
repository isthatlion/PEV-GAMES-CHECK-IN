import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fullName, isCleared, steps } from '@/lib/logic';
import { colors, font } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { Badge, Bib, RoleBadge, StepPills } from './ui';

export function PersonRow({ p, reason }: { p: Person; reason?: string }) {
  return (
    <Link href={{ pathname: '/person/[id]', params: { id: p.id } }} asChild>
      <Pressable style={s.row}>
        <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 160 }}>
          <View style={s.line}>
            <Text style={s.name}>{fullName(p)}</Text>
            <Bib bib={p.bib} />
            {p.vip ? <Badge label={p.vip.greetedAt ? 'VIP ✓' : 'VIP'} bg={colors.vip} fg="#1A1400" /> : null}
          </View>
          <View style={[s.line, { marginTop: 4 }]}>
            <RoleBadge role={p.role} />
            {reason ? <Text style={[s.warn, reason.startsWith('VIP') ? { color: colors.vip } : null]}>{reason}</Text> : isCleared(p) ? <Text style={s.ok}>Cleared</Text> : null}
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
    borderRadius: 2,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontFamily: font.display, fontSize: 24, letterSpacing: 0.8, color: colors.ink, paddingTop: 2 },
  ok: { color: colors.ok, fontFamily: font.semibold, fontSize: 13 },
  warn: { color: colors.warn, fontFamily: font.semibold, fontSize: 13 },
  chev: { color: colors.muted, fontSize: 24 },
});
