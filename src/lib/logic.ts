/* Rules for who is cleared, plus small formatting helpers. No UI in here. */
import { CONFIG } from './config';
import type { XCell } from './xlsx';
import type { Inspection, InspectionKind, Person, PersonFields, Role } from './types';

export type StepState = 'done' | 'todo' | 'fail';
export type Step = { key: string; short: string; label: string; state: StepState };

export const roleLabel = (id: Role) => CONFIG.roles.find((r) => r.id === id)?.label ?? id;
export const fullName = (p: Pick<Person, 'firstName' | 'lastName'>) =>
  `${p.firstName || ''} ${p.lastName || ''}`.trim() || 'Unnamed';
export const fmtTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

export const checklistFor = (kind: InspectionKind) =>
  kind === 'device' ? CONFIG.deviceChecklist : CONFIG.gearChecklist;
export const inspTitle = (kind: InspectionKind) => (kind === 'device' ? 'Device inspection' : 'Gear inspection');
const inspState = (c?: Inspection | null): StepState => (!c ? 'todo' : c.result === 'pass' ? 'done' : 'fail');

export function steps(p: Person): Step[] {
  const list: Step[] = [
    { key: 'waiver', short: 'Waiver', label: 'Waiver signed', state: p.waiver ? 'done' : 'todo' },
    { key: 'checkin', short: 'In', label: 'Checked in', state: p.checkedInAt ? 'done' : 'todo' },
  ];
  if (p.role === 'racer') {
    list.push({ key: 'device', short: 'Device', label: 'Device inspection', state: inspState(p.deviceCheck) });
    list.push({ key: 'gear', short: 'Gear', label: 'Gear inspection', state: inspState(p.gearCheck) });
  }
  return list;
}
export const isCleared = (p: Person) => steps(p).every((s) => s.state === 'done');
export const stepState = inspState;

export function attentionReason(p: Person): string | null {
  if (p.deviceCheck?.result === 'fail') return 'Failed device inspection';
  if (p.gearCheck?.result === 'fail') return 'Failed gear inspection';
  if (p.checkedInAt && !p.waiver) return 'Checked in without a waiver';
  if (p.role === 'racer' && p.checkedInAt && (!p.deviceCheck || !p.gearCheck)) return 'Checked in — awaiting inspection';
  return null;
}

const result = (r?: string) => (r === 'pass' ? 'Passed' : r === 'fail' ? 'Failed' : '');
const when = (iso?: string | null) => (iso ? new Date(iso) : null);

/** The spreadsheet export: one row per person. Dates are real date cells (local time). */
export function exportTable(people: Person[]): { header: string[]; rows: XCell[][] } {
  const contactCols = new Set(['Phone', 'Email', 'Guardian phone', 'Emergency phone']);
  const allCols: [string, (p: Person) => XCell][] = [
    ['Role', (p) => roleLabel(p.role)],
    ['First name', (p) => p.firstName],
    ['Last name', (p) => p.lastName],
    ['Bib', (p) => (/^[0-9]+$/.test(p.bib || '') ? Number(p.bib) : p.bib)],
    ['Phone', (p) => p.phone],
    ['Email', (p) => p.email],
    ['Minor', (p) => (p.isMinor ? 'Yes' : 'No')],
    ['Guardian', (p) => p.guardianName],
    ['Guardian phone', (p) => p.guardianPhone],
    ['Emergency contact', (p) => p.emergencyName],
    ['Emergency phone', (p) => p.emergencyPhone],
    ['Race class', (p) => p.deviceType],
    ['Device', (p) => p.deviceDesc],
    ['Waiver', (p) => (p.waiver ? (p.waiver.type === 'paper' ? 'Paper' : 'Digital') : '')],
    ['Waiver signer', (p) => p.waiver?.signerName],
    ['Waiver signed at', (p) => when(p.waiver?.signedAt)],
    ['Waiver version', (p) => p.waiver?.version],
    ['Checked in at', (p) => when(p.checkedInAt)],
    ['Checked in by', (p) => p.checkedInBy],
    ['Device check', (p) => result(p.deviceCheck?.result)],
    ['Device checked at', (p) => when(p.deviceCheck?.at)],
    ['Device checked by', (p) => p.deviceCheck?.by],
    ['Device check notes', (p) => p.deviceCheck?.notes],
    ['Gear check', (p) => result(p.gearCheck?.result)],
    ['Gear checked at', (p) => when(p.gearCheck?.at)],
    ['Gear checked by', (p) => p.gearCheck?.by],
    ['Gear check notes', (p) => p.gearCheck?.notes],
    ['Cleared', (p) => (isCleared(p) ? 'Yes' : 'No')],
    ['Registered at', (p) => when(p.createdAt)],
    ['Notes', (p) => p.notes],
  ];
  const cols = CONFIG.collectContactInfo ? allCols : allCols.filter(([h]) => !contactCols.has(h));
  const sorted = [...people].sort(
    (a, b) => a.role.localeCompare(b.role) || a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)
  );
  return { header: cols.map((c) => c[0]), rows: sorted.map((p) => cols.map((c) => c[1](p))) };
}

export const blankPerson = (role: Role = 'racer'): PersonFields => ({
  role,
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  isMinor: false,
  guardianName: '',
  guardianPhone: '',
  emergencyName: '',
  emergencyPhone: '',
  bib: '',
  deviceType: '',
  deviceDesc: '',
  notes: '',
});

export function sampleData(): (PersonFields & Partial<Person>)[] {
  const t = (minsAgo: number) => new Date(Date.now() - minsAgo * 60000).toISOString();
  const pass = (list: typeof CONFIG.deviceChecklist) =>
    Object.fromEntries(list.map((i) => [i.id, i.allowNA ? 'na' : 'pass'])) as Inspection['items'];
  const paper = (name: string) => ({
    type: 'paper' as const,
    signedAt: t(90),
    recordedBy: 'Sample',
    signerName: name,
    version: CONFIG.waiverVersion,
  });
  const base = (role: Role, firstName: string, lastName: string) => ({
    ...blankPerson(role),
    firstName,
    lastName,
    emergencyName: 'Jordan Lee',
    ...(CONFIG.collectContactInfo ? { phone: '416-555-0100', emergencyPhone: '416-555-0199' } : {}),
    log: [{ at: t(120), by: 'Sample', action: 'Registered (sample data)' }],
  });
  const ok = (at: number) => ({ checkedInAt: t(at), checkedInBy: 'Sample' });
  return [
    {
      ...base('racer', 'Alex', 'Rivera'), bib: '7', deviceType: 'E-Skate', deviceDesc: 'Exway Flex (33″ deck)',
      waiver: paper('Alex Rivera'), ...ok(60),
      deviceCheck: { result: 'pass', items: pass(CONFIG.deviceChecklist), by: 'Sample', at: t(50), notes: '' },
      gearCheck: { result: 'pass', items: pass(CONFIG.gearChecklist), by: 'Sample', at: t(48), notes: '' },
    },
    {
      ...base('racer', 'Priya', 'Shah'), bib: '12', deviceType: 'Onewheel', deviceDesc: 'Onewheel GT',
      waiver: paper('Priya Shah'), ...ok(40),
      deviceCheck: {
        result: 'fail', items: { ...pass(CONFIG.deviceChecklist), wheels: 'fail' }, by: 'Sample', at: t(30),
        notes: 'Tire pressure too low — re-inflate and come back.',
      },
    },
    {
      ...base('racer', 'Marcus', 'Chen'), bib: '21', deviceType: 'EUC', deviceDesc: 'Begode Mten5 (11″)',
      waiver: paper('Marcus Chen'), ...ok(20),
    },
    {
      ...base('racer', 'Sofia', 'Novak'), bib: '33', isMinor: true, guardianName: 'Elena Novak',
      ...(CONFIG.collectContactInfo ? { guardianPhone: '416-555-0142' } : {}), deviceType: 'E-Skate', deviceDesc: 'Backfire Mini (30″)',
    },
    { ...base('volunteer', 'Dana', 'Brooks'), waiver: paper('Dana Brooks'), ...ok(80) },
    { ...base('volunteer', 'Omar', 'Haddad') },
    { ...base('staff', 'Kim', 'Taylor'), waiver: paper('Kim Taylor'), ...ok(100) },
    { ...base('spectator', 'Liam', "O'Connor"), waiver: paper("Liam O'Connor"), ...ok(10) },
    { ...base('spectator', 'Grace', 'Kim') },
  ];
}
