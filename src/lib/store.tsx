/*
 * Data layer.
 *
 * ONLINE mode (Supabase configured in .env.local): every crew device shares one live database.
 *   - Changes show on screen immediately, are saved in a queue on the device, then sent to the
 *     database. If the Wi-Fi drops, the queue waits and sends when the connection is back.
 *   - Other devices' changes arrive live (Supabase Realtime).
 *   - A copy of the data is kept on the device so the app still opens offline.
 *
 * LOCAL mode (no Supabase settings): data stays on this device only, like the first prototype.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { CONFIG } from './config';
import { supabase } from './supabase';
import type { DeviceModels, EventData, LogEntry, Person, PersonFields } from './types';

/* ---------- Types ---------- */
export type CrewMember = { name: string; login: string; isAdmin: boolean; hasPin: boolean; mustChangePin: boolean; addedAt?: string };
export type CrewName = { name: string; login: string; has_pin: boolean };
type Me = { name: string; isAdmin: boolean; mustChangePin?: boolean } | null;
export type Sync = { mode: 'local' | 'online'; connected: boolean; pending: number; error: string };

type Op =
  | { kind: 'addPerson'; row: Record<string, unknown> }
  | { kind: 'patchPerson'; id: string; patch: Record<string, unknown> }
  | { kind: 'deletePerson'; id: string }
  | { kind: 'addActivity'; row: ActivityRow }
  | { kind: 'eventName'; name: string }
  | { kind: 'deviceModels'; models: DeviceModels }
  | { kind: 'deleteAll' };

type ActivityRow = { id: string; person_id: string; at: string; by: string; action: string };

type StoreValue = {
  ready: boolean;
  data: EventData;
  /** Signed-in crew member (null = show the lock screen). */
  crew: Me;
  crewName: string;
  isAdmin: boolean;
  sync: Sync;
  /** Online mode: signed in, but that name was taken off the crew list. */
  removedFromCrew: boolean;
  /** Names for the lock-screen dropdown. */
  crewNames: CrewName[];
  loadCrewNames: () => Promise<string | null>;
  /** Fetch one person's latest record (call when a screen about them opens). */
  refreshPerson: (id: string) => void;
  // Sign-in
  unlock: (name: string) => void; // local mode
  signIn: (name: string, password: string) => Promise<string | null>;
  lock: () => void;
  // People
  get: (id: string) => Person | undefined;
  add: (fields: PersonFields) => Person;
  update: (id: string, changes: Partial<Person>, action?: string) => void;
  remove: (id: string) => void;
  addMany: (list: (PersonFields & Partial<Person>)[]) => void;
  /** Deletes every profile created by one ticket-list import. Returns how many. */
  removeBatch: (batch: string) => number;
  setEventName: (name: string) => void;
  /** Admins: save the device model lists. */
  setDeviceModels: (models: DeviceModels) => void;
  /** False until the database has the device_models column (supabase/05-device-models.sql). */
  deviceModelsReady: boolean;
  replaceAll: (json: string) => void;
  clear: () => void;
  // Crew list (online, admins)
  crewList: CrewMember[];
  saveCrew: (m: { name: string; isAdmin: boolean }) => Promise<string | null>;
  removeCrew: (name: string) => Promise<string | null>;
  /** Admins: set or reset someone's PIN (signs them out everywhere). */
  setPin: (name: string, pin: string) => Promise<string | null>;
  /** Signed-in crew member changes their own PIN (needs the current one), then is signed back in with it. */
  changeMyPin: (current: string, next: string) => Promise<string | null>;
};

/* ---------- Helpers ---------- */
const LOCAL_DATA_KEY = 'minipev.data.v2';
const LOCAL_CREW_KEY = 'minipev.crew';
const CACHE_KEY = 'minipev.cache.v1';
const QUEUE_KEY = 'minipev.queue.v1';

const fresh = (): EventData => ({ eventName: CONFIG.defaultEventName, people: [] });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

// App field name ↔ database column name.
const COLS: [keyof Person, string][] = [
  ['id', 'id'],
  ['createdAt', 'created_at'],
  ['role', 'role'],
  ['firstName', 'first_name'],
  ['lastName', 'last_name'],
  ['phone', 'phone'],
  ['email', 'email'],
  ['isMinor', 'is_minor'],
  ['guardianName', 'guardian_name'],
  ['guardianPhone', 'guardian_phone'],
  ['emergencyName', 'emergency_name'],
  ['emergencyPhone', 'emergency_phone'],
  ['bib', 'bib'],
  ['deviceType', 'device_type'],
  ['deviceDesc', 'device_desc'],
  ['notes', 'notes'],
  ['waiver', 'waiver'],
  ['checkedInAt', 'checked_in_at'],
  ['checkedInBy', 'checked_in_by'],
  ['deviceCheck', 'device_check'],
  ['gearCheck', 'gear_check'],
  // Newer columns (supabase/06-second-class-import.sql). Only sent when a person actually has them.
  ['secondClass', 'second_class'],
  ['importBatch', 'import_batch'],
  ['vip', 'vip'],
];
function toRow(p: Partial<Person>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const [k, c] of COLS) if (k in p) row[c] = (p as Record<string, unknown>)[k] ?? null;
  return row;
}
function fromRow(row: Record<string, unknown>, log: LogEntry[] = []): Person {
  const p: Record<string, unknown> = { log };
  for (const [k, c] of COLS) p[k] = row[c] ?? (typeof row[c] === 'boolean' ? false : row[c]);
  for (const k of ['firstName', 'lastName', 'phone', 'email', 'guardianName', 'guardianPhone', 'emergencyName',
    'emergencyPhone', 'bib', 'deviceType', 'deviceDesc', 'notes'])
    p[k] = p[k] ?? '';
  return p as unknown as Person;
}
const toLog = (a: ActivityRow): LogEntry & { id: string } => ({ id: a.id, at: a.at, by: a.by, action: a.action });

/** A dropped connection (retry later) vs. the database saying no (don't retry). */
function isNetworkError(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? e);
  return /network|fetch|timed? ?out|offline|Failed to fetch|Load failed/i.test(msg);
}

async function fetchAll<T>(table: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from(table).select('*').order(order).range(from, from + 999);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < 1000) return out;
  }
}

const StoreContext = createContext<StoreValue | null>(null);

/* ====================================================================== */
export function StoreProvider({ children }: { children: ReactNode }) {
  const online = !!supabase;
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<EventData>(fresh);
  const dataRef = useRef(data);
  const [localCrew, setLocalCrew] = useState<{ name: string } | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [crewList, setCrewList] = useState<CrewMember[]>([]);
  const [deviceModelsReady, setDeviceModelsReady] = useState(!online);
  const [crewLoaded, setCrewLoaded] = useState(false);
  const [crewNames, setCrewNames] = useState<CrewName[]>([]);
  const [sync, setSync] = useState<Sync>({ mode: online ? 'online' : 'local', connected: false, pending: 0, error: '' });
  const queue = useRef<Op[]>([]);
  const flushing = useRef(false);

  const email = session?.user.email?.toLowerCase();
  const meRow = crewList.find((c) => c.login === email);
  const crew = useMemo<Me>(
    () =>
      online
        ? session && meRow
          ? { name: meRow.name, isAdmin: meRow.isAdmin, mustChangePin: meRow.mustChangePin }
          : null
        : localCrew
          ? { name: localCrew.name, isAdmin: true }
          : null,
    [online, session, meRow, localCrew]
  );
  const crewName = crew?.name || 'Crew';
  const crewNameRef = useRef(crewName);
  crewNameRef.current = crewName;

  /* ---------- state helpers ---------- */
  const setAll = useCallback(
    (next: EventData) => {
      dataRef.current = next;
      setData(next);
      AsyncStorage.setItem(online ? CACHE_KEY : LOCAL_DATA_KEY, JSON.stringify(next)).catch(() => {});
    },
    [online]
  );
  const saveQueue = useCallback(() => {
    AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue.current)).catch(() => {});
    setSync((s) => ({ ...s, pending: queue.current.length }));
  }, []);

  /** Apply an operation to the on-screen data (used for our own changes and when replaying the queue). */
  const applyOp = useCallback((d: EventData, op: Op): EventData => {
    switch (op.kind) {
      case 'addPerson': {
        const p = fromRow(op.row);
        return d.people.some((x) => x.id === p.id) ? d : { ...d, people: [...d.people, p] };
      }
      case 'patchPerson': {
        const patch = fromRow({ ...op.patch });
        const keys = Object.keys(op.patch);
        return {
          ...d,
          people: d.people.map((p) => {
            if (p.id !== op.id) return p;
            const next = { ...p } as Record<string, unknown>;
            for (const [k, c] of COLS) if (keys.includes(c)) next[k] = (patch as unknown as Record<string, unknown>)[k];
            return next as unknown as Person;
          }),
        };
      }
      case 'deletePerson':
        return { ...d, people: d.people.filter((p) => p.id !== op.id) };
      case 'addActivity':
        return {
          ...d,
          people: d.people.map((p) =>
            p.id === op.row.person_id && !(p.log as (LogEntry & { id?: string })[]).some((l) => l.id === op.row.id)
              ? { ...p, log: [...p.log, toLog(op.row)] }
              : p
          ),
        };
      case 'eventName':
        return { ...d, eventName: op.name };
      case 'deviceModels':
        return { ...d, deviceModels: op.models };
      case 'deleteAll':
        return { ...d, people: [] };
    }
  }, []);

  /* ---------- sending the queue ---------- */
  const sendOp = useCallback(async (op: Op) => {
    const db = supabase!;
    switch (op.kind) {
      case 'addPerson': {
        let { error } = await db.from('people').upsert(op.row, { onConflict: 'id', ignoreDuplicates: true });
        // Two devices gave out the same bib while offline: keep the person, clear the bib, flag it.
        if (error?.code === '23505' && op.row.bib) {
          const bib = op.row.bib;
          ({ error } = await db
            .from('people')
            .upsert({ ...op.row, bib: '', notes: `${op.row.notes ? `${op.row.notes}\n` : ''}⚠ Bib #${bib} was already taken — assign a new one.` }, { onConflict: 'id', ignoreDuplicates: true }));
        }
        return error;
      }
      case 'patchPerson':
        return (await db.from('people').update(op.patch).eq('id', op.id)).error;
      case 'deletePerson':
        return (await db.from('people').delete().eq('id', op.id)).error;
      case 'addActivity':
        return (await db.from('activity').upsert(op.row, { onConflict: 'id', ignoreDuplicates: true })).error;
      case 'eventName':
        return (await db.from('settings').update({ event_name: op.name }).eq('id', 1)).error;
      case 'deviceModels':
        return (await db.from('settings').update({ device_models: op.models }).eq('id', 1)).error;
      case 'deleteAll':
        return (await db.from('people').delete().neq('id', '')).error;
    }
  }, []);

  const flush = useCallback(async () => {
    if (!online || flushing.current || !queue.current.length) return;
    flushing.current = true;
    try {
      while (queue.current.length) {
        const op = queue.current[0];
        let error: unknown = null;
        try {
          error = await sendOp(op);
        } catch (e) {
          error = e;
        }
        if (error && isNetworkError(error)) {
          setSync((s) => ({ ...s, connected: false }));
          break; // try again later
        }
        if (error) {
          // The database refused it (e.g. not allowed). Drop it so the queue doesn't jam, and say so.
          const msg = (error as { message?: string }).message ?? String(error);
          setSync((s) => ({ ...s, error: `A change couldn't be saved: ${msg}` }));
        } else {
          setSync((s) => ({ ...s, connected: true, error: '' }));
        }
        queue.current.shift();
        saveQueue();
      }
    } finally {
      flushing.current = false;
    }
  }, [online, sendOp, saveQueue]);

  /** Record a change: show it now, remember it, send it. */
  const run = useCallback(
    (ops: Op[]) => {
      let d = dataRef.current;
      for (const op of ops) d = applyOp(d, op);
      setAll(d);
      if (!online) return;
      queue.current.push(...ops);
      saveQueue();
      flush();
    },
    [applyOp, setAll, online, saveQueue, flush]
  );

  /* ---------- loading everything from the database ---------- */
  const refresh = useCallback(async () => {
    if (!online) return;
    try {
      const [people, activity, settings, models, crewRows] = await Promise.all([
        fetchAll<Record<string, unknown>>('people', 'created_at'),
        fetchAll<ActivityRow>('activity', 'at'),
        supabase!.from('settings').select('event_name').eq('id', 1).maybeSingle(),
        // Separate query: older databases don't have this column yet, and that must not stop loading.
        supabase!.from('settings').select('device_models').eq('id', 1).maybeSingle(),
        fetchAll<Record<string, unknown>>('crew', 'name'),
      ]);
      const logs = new Map<string, LogEntry[]>();
      for (const a of activity) logs.set(a.person_id, [...(logs.get(a.person_id) ?? []), toLog(a)]);
      let d: EventData = {
        eventName: (settings.data?.event_name as string) || CONFIG.defaultEventName,
        deviceModels: models.error ? undefined : ((models.data?.device_models as DeviceModels) ?? {}),
        people: people.map((r) => fromRow(r, logs.get(r.id as string) ?? [])),
      };
      // Changes not sent yet still win on screen.
      for (const op of queue.current) d = applyOp(d, op);
      setAll(d);
      setCrewList(
        crewRows.map((c) => ({
          name: c.name as string,
          login: c.login as string,
          isAdmin: !!c.is_admin,
          hasPin: !!c.has_pin,
          mustChangePin: !!c.must_change_pin, // needs supabase/09-own-pin.sql; false until then
          addedAt: c.added_at as string,
        }))
      );
      setDeviceModelsReady(!models.error);
      setCrewLoaded(true);
      setSync((s) => ({ ...s, connected: true }));
    } catch (e) {
      if (isNetworkError(e)) setSync((s) => ({ ...s, connected: false }));
      else setSync((s) => ({ ...s, error: String((e as { message?: string }).message ?? e) }));
      setCrewLoaded(true);
    }
  }, [online, applyOp, setAll]);

  /* ---------- start-up ---------- */
  useEffect(() => {
    (async () => {
      try {
        if (!online) {
          const [d, c] = await Promise.all([AsyncStorage.getItem(LOCAL_DATA_KEY), AsyncStorage.getItem(LOCAL_CREW_KEY)]);
          const parsed = d ? (JSON.parse(d) as EventData) : null;
          if (parsed && Array.isArray(parsed.people)) {
            if (parsed.eventName === 'Mini PEV Race') parsed.eventName = CONFIG.defaultEventName;
            dataRef.current = parsed;
            setData(parsed);
          }
          if (c) setLocalCrew(JSON.parse(c));
          setReady(true);
          return;
        }
        const [cache, q] = await Promise.all([AsyncStorage.getItem(CACHE_KEY), AsyncStorage.getItem(QUEUE_KEY)]);
        if (cache) {
          const parsed = JSON.parse(cache) as EventData;
          dataRef.current = parsed;
          setData(parsed);
        }
        if (q) queue.current = JSON.parse(q);
        setSync((s) => ({ ...s, pending: queue.current.length }));
        const { data: sess } = await supabase!.auth.getSession();
        setSession(sess.session);
      } catch {
        // Corrupt storage: start clean rather than crash.
      }
      setReady(true);
    })();
    if (!online) return;
    const { data: sub } = supabase!.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [online]);

  /* ---------- when signed in: load, go live, keep retrying ---------- */
  const userId = session?.user.id;
  useEffect(() => {
    if (!online || !userId) return;
    setCrewLoaded(false);
    refresh().then(flush);

    const db = supabase!;
    const channel = db
      .channel('minipev-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'people' }, (msg) => {
        const d = dataRef.current;
        if (msg.eventType === 'DELETE') {
          const id = (msg.old as { id: string }).id;
          return setAll({ ...d, people: d.people.filter((p) => p.id !== id) });
        }
        const row = msg.new as Record<string, unknown>;
        const existing = d.people.find((p) => p.id === row.id);
        let next: EventData = existing
          ? { ...d, people: d.people.map((p) => (p.id === row.id ? fromRow(row, p.log) : p)) }
          : { ...d, people: [...d.people, fromRow(row)] };
        for (const op of queue.current) if ('id' in op && op.id === row.id) next = applyOp(next, op);
        setAll(next);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity' }, (msg) =>
        setAll(applyOp(dataRef.current, { kind: 'addActivity', row: msg.new as ActivityRow }))
      )
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'settings' }, (msg) =>
        setAll({
          ...dataRef.current,
          eventName: (msg.new as { event_name: string }).event_name,
          ...('device_models' in msg.new ? { deviceModels: (msg.new as { device_models: DeviceModels }).device_models ?? {} } : {}),
        })
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'crew' }, () => refresh())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setSync((s) => ({ ...s, connected: true }));
          refresh().then(flush); // catch anything missed while disconnected
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setSync((s) => ({ ...s, connected: false }));
        }
      });

    // Every 15 s: retry anything waiting, and check the database still answers.
    const ping = async () => {
      flush();
      try {
        const { data: row, error } = await db.from('settings').select('id').eq('id', 1).maybeSingle();
        // Any answer (even a refusal) means the database is reachable.
        setSync((s) => ({ ...s, connected: !error || !isNetworkError(error) }));
        // The settings row always exists, so an empty answer means this sign-in no longer counts
        // (PIN reset or removed from the crew): go back to the lock screen.
        if (!error && !row && (await db.auth.getSession()).data.session) await db.auth.signOut({ scope: 'local' });
      } catch {
        setSync((s) => ({ ...s, connected: false }));
      }
    };
    const timer = setInterval(ping, 15000);
    const appState = AppState.addEventListener('change', (st) => {
      if (st === 'active') refresh().then(flush);
    });
    // Web: the browser knows straight away when Wi-Fi drops or returns.
    const w = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null;
    const goOffline = () => setSync((s) => ({ ...s, connected: false }));
    const goOnline = () => refresh().then(flush);
    w?.addEventListener('offline', goOffline);
    w?.addEventListener('online', goOnline);
    return () => {
      clearInterval(timer);
      appState.remove();
      w?.removeEventListener('offline', goOffline);
      w?.removeEventListener('online', goOnline);
      db.removeChannel(channel);
    };
  }, [online, userId, refresh, flush, applyOp, setAll]);

  /** Stable, so the lock screen can call it once on open without looping. */
  const loadCrewNames = useCallback(async () => {
    const { data: rows, error } = await supabase!.rpc('crew_names');
    if (error) return isNetworkError(error) ? 'No connection — check the Wi-Fi and try again.' : error.message;
    setCrewNames((rows ?? []) as CrewName[]);
    return null;
  }, []);

  const refreshPerson = useCallback(
    async (id: string) => {
      if (!online) return;
      try {
        const [{ data: row, error }, { data: acts }] = await Promise.all([
          supabase!.from('people').select('*').eq('id', id).maybeSingle(),
          supabase!.from('activity').select('*').eq('person_id', id).order('at'),
        ]);
        if (error || !row) return;
        const d = dataRef.current;
        let next: EventData = {
          ...d,
          people: d.people.some((p) => p.id === id)
            ? d.people.map((p) => (p.id === id ? fromRow(row, ((acts ?? []) as ActivityRow[]).map(toLog)) : p))
            : [...d.people, fromRow(row, ((acts ?? []) as ActivityRow[]).map(toLog))],
        };
        for (const op of queue.current) if (('id' in op && op.id === id) || (op.kind === 'addActivity' && op.row.person_id === id)) next = applyOp(next, op);
        setAll(next);
      } catch {
        // Offline: keep what we have.
      }
    },
    [online, applyOp, setAll]
  );

  /* ---------- public API ---------- */
  const value = useMemo<StoreValue>(() => {
    const activity = (personId: string, action: string): Op => ({
      kind: 'addActivity',
      row: { id: uid(), person_id: personId, at: now(), by: crewNameRef.current, action },
    });
    const authMsg = (e: { message?: string } | null) => (e ? e.message ?? 'Something went wrong' : null);

    return {
      ready: ready && (!online || !session || crewLoaded),
      data,
      crew,
      crewName,
      isAdmin: !!crew?.isAdmin,
      sync,
      removedFromCrew: !!(online && session && crewLoaded && !meRow),
      crewNames,
      loadCrewNames,
      refreshPerson,

      unlock(name) {
        setLocalCrew({ name });
        AsyncStorage.setItem(LOCAL_CREW_KEY, JSON.stringify({ name, at: now() }));
      },
      async signIn(name, pin) {
        const member = crewNames.find((c) => c.name === name);
        if (!member) return 'Pick your name from the list';
        if (!member.has_pin) return `${name} doesn't have a PIN yet. Ask an admin to set one in Settings → Manage crew.`;
        if (!/^[0-9]{4,8}$/.test(pin.trim())) return 'Your PIN is 4 to 8 digits';
        const { error } = await supabase!.auth.signInWithPassword({ email: member.login, password: `minipev:${pin.trim()}` });
        // Failsafe: a wrong name pick shows up as a PIN mismatch.
        if (error?.message === 'Invalid login credentials') return `That PIN doesn't match ${name}. Check you picked your own name.`;
        return authMsg(error);
      },
      lock() {
        if (online) {
          supabase!.auth.signOut();
          setCrewList([]);
        } else {
          setLocalCrew(null);
          AsyncStorage.removeItem(LOCAL_CREW_KEY);
        }
      },

      get: (id) => data.people.find((p) => p.id === id),
      add(fields) {
        const p: Person = { ...fields, id: uid(), createdAt: now(), log: [] };
        run([{ kind: 'addPerson', row: toRow(p) }, activity(p.id, 'Registered')]);
        return p;
      },
      update(id, changes, action) {
        const ops: Op[] = [{ kind: 'patchPerson', id, patch: toRow(changes) }];
        if (action) ops.push(activity(id, action));
        run(ops);
      },
      remove(id) {
        run([{ kind: 'deletePerson', id }]);
      },
      removeBatch(batch) {
        const ids = dataRef.current.people.filter((p) => p.importBatch === batch).map((p) => p.id);
        run(ids.map((id) => ({ kind: 'deletePerson', id }) as Op));
        return ids.length;
      },
      addMany(list) {
        const ops: Op[] = [];
        for (const f of list) {
          const p = { ...f, id: uid(), createdAt: now() } as Person;
          ops.push({ kind: 'addPerson', row: toRow(p) });
          for (const l of f.log ?? []) ops.push({ kind: 'addActivity', row: { id: uid(), person_id: p.id, ...l } });
        }
        run(ops);
      },
      setEventName(name) {
        run([{ kind: 'eventName', name }]);
      },
      setDeviceModels(models) {
        run([{ kind: 'deviceModels', models }]);
      },
      deviceModelsReady,
      replaceAll(json) {
        const d = JSON.parse(json) as EventData;
        if (!d || !Array.isArray(d.people)) throw new Error('Not a Mini PEV Check backup file');
        const ops: Op[] = [{ kind: 'deleteAll' }, { kind: 'eventName', name: d.eventName || CONFIG.defaultEventName }];
        for (const p of d.people) {
          ops.push({ kind: 'addPerson', row: toRow(p) });
          for (const l of p.log ?? []) ops.push({ kind: 'addActivity', row: { id: uid(), person_id: p.id, at: l.at, by: l.by, action: l.action } });
        }
        run(ops);
      },
      clear() {
        run([{ kind: 'deleteAll' }]);
      },

      crewList,
      async saveCrew(m) {
        const { error } = await supabase!.from('crew').upsert({
          name: m.name.trim(),
          is_admin: m.isAdmin,
          added_by: crewNameRef.current,
        });
        if (!error) refresh();
        return authMsg(error);
      },
      async setPin(name, pin) {
        if (!/^[0-9]{6,8}$/.test(pin.trim())) return 'PIN must be 6 to 8 digits';
        const { error } = await supabase!.rpc('set_crew_pin', { p_name: name, p_pin: pin.trim() });
        if (!error) refresh();
        return authMsg(error);
      },
      async changeMyPin(current, next) {
        if (!/^[0-9]{4,8}$/.test(current.trim())) return 'Type your current PIN';
        if (!/^[0-9]{6,8}$/.test(next.trim())) return 'Your new PIN must be 6 to 8 digits';
        const login = session?.user.email;
        if (!login) return 'Sign in again first';
        const { error } = await supabase!.rpc('change_my_pin', { p_current: current.trim(), p_new: next.trim() });
        if (error) {
          if (/change_my_pin/.test(error.message)) return 'The database needs an update first: run supabase/09-own-pin.sql in Supabase.';
          return authMsg(error);
        }
        // Changing the PIN ends every sign-in, this one too: sign straight back in with the new PIN.
        const again = await supabase!.auth.signInWithPassword({ email: login, password: `minipev:${next.trim()}` });
        if (again.error) return 'PIN changed. Please sign in again with your new PIN.';
        await refresh();
        return null;
      },
      async removeCrew(name) {
        const { error } = await supabase!.from('crew').delete().eq('name', name);
        if (!error) refresh();
        return authMsg(error);
      },
    };
  }, [ready, online, session, crewLoaded, data, crew, crewName, sync, meRow, crewList, crewNames, loadCrewNames, refreshPerson, run, refresh, deviceModelsReady]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
