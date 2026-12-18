/*
 * Ticket-list import: turns the ticketing site's attendee CSV into profiles.
 *
 * How each line is read (ticket names have typos like "Admisson", so we match keywords):
 *   "...Secondary PEV..."   → a 2nd race class on the same person (matched by first + last name)
 *   "...E-Skate Race..."    → Racer, class E-Skate
 *   "...EUC Race..."        → Racer, class EUC
 *   "...Onewheel Race..."   → Racer, class Onewheel
 *   "...Spectator..."       → Spectator
 *   "VIP" anywhere in the name → also marked VIP (a plain "VIP" ticket is a Spectator); crew pick who greets them.
 * Event name, location and ticket quantity are ignored; the TOTALS line is skipped.
 *
 * Extra tickets under one name (3 EUC tickets, a racer's spectator ticket, 2 spectator tickets) become
 * guest placeholders ("Guest of Alex Shi") with a note saying whose guest they are.
 * Nothing here saves anything: it only builds the plan the preview shows.
 */
import { CONFIG } from './config';
import { blankPerson } from './logic';
import type { Person, PersonFields, Role } from './types';

export type TicketKind = 'race' | 'secondary' | 'spectator' | 'unknown';
type Ticket = { line: number; first: string; last: string; type: string; kind: TicketKind; cls: string; vip: boolean };

export type Planned = {
  fields: PersonFields & Partial<Person>;
  /** Shown in the preview. */
  summary: string;
  guestOf?: string;
  flag?: string;
};
export type ImportPlan = {
  batch: string;
  tickets: number;
  create: Planned[];
  skipped: { name: string; why: string }[];
  flags: { name: string; why: string }[];
  unknown: { line: number; text: string }[];
};

/* ---------- CSV ---------- */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/* ---------- names ---------- */
/** "BRIAN" / "horacio" → "Brian" / "Horacio". Names typed in mixed case ("McDonald") are left alone. */
export function tidyName(n: string) {
  const t = n.trim().replace(/\s+/g, ' ');
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}
const keyOf = (first: string, last: string) => `${first} ${last}`.toLowerCase().replace(/\s+/g, ' ').trim();

/* ---------- tickets ---------- */
export function classify(type: string): { kind: TicketKind; cls: string; vip: boolean } {
  const t = type.toLowerCase();
  const vip = /\bvip\b/.test(t);
  if (/secondary/.test(t)) return { kind: 'secondary', cls: '', vip };
  if (/e-?\s?skate\s+race/.test(t)) return { kind: 'race', cls: 'E-Skate', vip };
  if (/\beuc\s+race/.test(t)) return { kind: 'race', cls: 'EUC', vip };
  if (/one\s?wheel\s+race/.test(t)) return { kind: 'race', cls: 'Onewheel', vip };
  if (/spectator/.test(t) || vip) return { kind: 'spectator', cls: '', vip };
  return { kind: 'unknown', cls: '', vip };
}

const VIP_NOTE = 'VIP ticket';
const vipFrom = (on: boolean): Partial<Person> =>
  on ? { vip: { greetWith: '', note: VIP_NOTE, greetedAt: null, greetedBy: null } } : {};
const VIP_FLAG = 'VIP: pick which staff member greets them (Edit details).';

/** The 2nd class a Secondary ticket gives: the other of Onewheel / E-Skate, or '' (confirm on the day) after EUC. */
function secondFor(main: string) {
  const choices = CONFIG.secondClassTypes.filter((t) => t !== main);
  return choices.length === 1 ? choices[0] : '';
}

export function planImport(csv: string, existing: Person[], who: string): ImportPlan {
  const rows = parseCSV(csv);
  const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const col = (name: string) => head.findIndex((h) => h === name);
  const iFirst = col('attendee first name');
  const iLast = col('attendee last name');
  const iType = col('ticket type');
  if (iFirst < 0 || iLast < 0 || iType < 0)
    throw new Error('This file is missing the "Attendee first name", "Attendee last name" or "Ticket type" column.');

  const batch = `import-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
  const plan: ImportPlan = { batch, tickets: 0, create: [], skipped: [], flags: [], unknown: [] };
  const at = new Date().toISOString();

  // Read every ticket line, grouped by person (first + last name, ignoring capitals and spaces).
  const people = new Map<string, Ticket[]>();
  rows.slice(1).forEach((r, i) => {
    const first = tidyName(r[iFirst] ?? '');
    const last = tidyName(r[iLast] ?? '');
    const type = (r[iType] ?? '').trim();
    if (/^totals?$/i.test(first) || (!first && !last)) return;
    plan.tickets++;
    const { kind, cls, vip } = classify(type);
    if (kind === 'unknown') return plan.unknown.push({ line: i + 2, text: `${first} ${last} — "${type}"` });
    const k = keyOf(first, last);
    people.set(k, [...(people.get(k) ?? []), { line: i + 2, first, last, type, kind, cls, vip }]);
  });

  const exists = (first: string, last: string, role: Role) =>
    existing.some((p) => p.role === role && keyOf(p.firstName, p.lastName) === keyOf(first, last));

  const make = (role: Role, first: string, last: string, extra: Partial<Person>, notes: string[]): Planned['fields'] => ({
    ...blankPerson(role),
    firstName: first,
    lastName: last,
    ...extra,
    notes: notes.join('\n'),
    importBatch: batch,
    log: [{ at, by: who, action: 'Imported from ticket list' }],
  });

  for (const tickets of people.values()) {
    const { first, last } = tickets[0];
    const name = `${first} ${last}`;
    const races = tickets.filter((t) => t.kind === 'race');
    const seconds = tickets.filter((t) => t.kind === 'secondary');
    const specs = tickets.filter((t) => t.kind === 'spectator');
    const guests: { role: Role; cls: string; type: string; vip: boolean }[] = [];

    // The person themself: a racer if they have any race ticket, otherwise a spectator.
    if (races.length || seconds.length) {
      const main = races[0];
      const notes = [`From ticket list: ${(main ?? seconds[0]).type}`];
      let second: Person['secondClass'] = null;
      let flag: string | undefined;
      for (const r of races.slice(1)) {
        // Another race ticket in a different class is a 2nd class; the same class again is a guest's ticket.
        if (!second && r.cls !== main.cls && CONFIG.secondClassTypes.includes(r.cls)) {
          second = { deviceType: r.cls, deviceDesc: '', deviceCheck: null };
          notes.push(`Also from ticket list: ${r.type}`);
        } else guests.push({ role: 'racer', cls: r.cls, type: r.type, vip: r.vip });
      }
      for (const t of seconds) {
        if (!main) {
          flag = 'Has a Secondary PEV ticket but no main race ticket — pick both classes on the day.';
          continue;
        }
        if (second) {
          flag = 'More than one second-class ticket — check with the racer.';
          continue;
        }
        second = { deviceType: secondFor(main.cls), deviceDesc: '', deviceCheck: null };
        notes.push(
          second.deviceType
            ? `2nd class from "${t.type}" ticket: set to ${second.deviceType} (the other of Onewheel / E-Skate).`
            : `2nd class from "${t.type}" ticket: Onewheel or E-Skate — confirm on the day.`
        );
        if (!second.deviceType) flag = 'Second race class not known (main class is EUC): confirm Onewheel or E-Skate on the day.';
      }
      if (exists(first, last, 'racer')) plan.skipped.push({ name, why: 'Racer already in the app' });
      else {
        const cls = main?.cls ?? '';
        const vip = !!main?.vip || seconds.some((t) => t.vip);
        const label = [cls || 'class not set', second ? `+ ${second.deviceType || 'Onewheel or E-Skate?'}` : ''].filter(Boolean).join(' ');
        plan.create.push({
          fields: make('racer', first, last, { deviceType: cls, secondClass: second ?? undefined, ...vipFrom(vip) }, notes),
          summary: `Racer · ${label}${vip ? ' · VIP' : ''}`,
          flag,
        });
        if (flag) plan.flags.push({ name, why: flag });
        if (vip) plan.flags.push({ name, why: VIP_FLAG });
      }
      for (const s of specs) guests.push({ role: 'spectator', cls: '', type: s.type, vip: s.vip });
    } else {
      // A VIP ticket goes to the person themself before a plain spectator ticket does.
      const own = specs.find((t) => t.vip) ?? specs[0];
      if (exists(first, last, 'spectator')) plan.skipped.push({ name, why: 'Spectator already in the app' });
      else {
        plan.create.push({
          fields: make('spectator', first, last, vipFrom(own.vip), [`From ticket list: ${own.type}`]),
          summary: `Spectator${own.vip ? ' · VIP' : ''}`,
        });
        if (own.vip) plan.flags.push({ name, why: VIP_FLAG });
      }
      for (const s of specs.filter((t) => t !== own)) guests.push({ role: 'spectator', cls: '', type: s.type, vip: s.vip });
    }

    // Guest placeholders: "Guest of Alex Shi", or "Guest 1 of …", "Guest 2 of …" when there are several.
    guests.forEach((g, i) => {
      const gFirst = guests.length > 1 ? `Guest ${i + 1}` : 'Guest';
      const gLast = `of ${name}`;
      if (exists(gFirst, gLast, g.role)) return plan.skipped.push({ name: `${gFirst} ${gLast}`, why: 'Guest already in the app' });
      plan.create.push({
        fields: make(g.role, gFirst, gLast, { ...(g.role === 'racer' ? { deviceType: g.cls } : {}), ...vipFrom(g.vip) }, [
          `Guest of ${name} (extra "${g.type}" ticket bought under their name). Rename to the real person at check-in.`,
        ]),
        summary: `${g.role === 'racer' ? `Racer · ${g.cls}` : 'Spectator'}${g.vip ? ' · VIP' : ''} · guest of ${name}`,
        guestOf: name,
      });
    });
  }
  return plan;
}
