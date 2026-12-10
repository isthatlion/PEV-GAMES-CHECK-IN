/*
 * Data layer. For now everything is saved on this device (AsyncStorage; localStorage on web).
 * When we move to a shared online database, this is the file that changes.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CONFIG } from './config';
import type { EventData, Person, PersonFields } from './types';

const DATA_KEY = 'minipev.data.v2';
const CREW_KEY = 'minipev.crew';

type Crew = { name: string; at: string } | null;

type StoreValue = {
  ready: boolean;
  data: EventData;
  crew: Crew;
  crewName: string;
  unlock: (name: string) => void;
  lock: () => void;
  get: (id: string) => Person | undefined;
  add: (fields: PersonFields) => Person;
  update: (id: string, changes: Partial<Person>, action?: string) => void;
  remove: (id: string) => void;
  addMany: (list: (PersonFields & Partial<Person>)[]) => void;
  setEventName: (name: string) => void;
  replaceAll: (json: string) => void;
  clear: () => void;
};

const fresh = (): EventData => ({ eventName: CONFIG.defaultEventName, people: [] });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => new Date().toISOString();

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<EventData>(fresh);
  const [crew, setCrew] = useState<Crew>(null);
  const dataRef = useRef(data);
  const crewName = crew?.name || 'Crew';

  useEffect(() => {
    (async () => {
      try {
        const [d, c] = await Promise.all([AsyncStorage.getItem(DATA_KEY), AsyncStorage.getItem(CREW_KEY)]);
        const parsed = d ? (JSON.parse(d) as EventData) : null;
        if (parsed && Array.isArray(parsed.people)) {
          // Early test builds saved a generic name; switch those to the real event.
          if (parsed.eventName === 'Mini PEV Race') parsed.eventName = CONFIG.defaultEventName;
          dataRef.current = parsed;
          setData(parsed);
        }
        if (c) setCrew(JSON.parse(c));
      } catch {
        // Corrupt storage: start clean rather than crash.
      }
      setReady(true);
    })();
  }, []);

  // Every change goes through here: update memory, then save.
  const commit = useCallback((next: EventData) => {
    dataRef.current = next;
    setData(next);
    AsyncStorage.setItem(DATA_KEY, JSON.stringify(next)).catch(() => {
      console.warn('Could not save data');
    });
  }, []);

  const value = useMemo<StoreValue>(() => {
    const logEntry = (action: string) => ({ at: now(), by: crewName, action });
    const cur = () => dataRef.current;
    return {
      ready,
      data,
      crew,
      crewName,
      unlock(name) {
        const c = { name, at: now() };
        setCrew(c);
        AsyncStorage.setItem(CREW_KEY, JSON.stringify(c));
      },
      lock() {
        setCrew(null);
        AsyncStorage.removeItem(CREW_KEY);
      },
      get: (id) => data.people.find((p) => p.id === id),
      add(fields) {
        const p: Person = { ...fields, id: uid(), createdAt: now(), log: [logEntry('Registered')] };
        commit({ ...cur(), people: [...cur().people, p] });
        return p;
      },
      update(id, changes, action) {
        commit({
          ...cur(),
          people: cur().people.map((p) =>
            p.id === id ? { ...p, ...changes, log: action ? [...(p.log || []), logEntry(action)] : p.log } : p
          ),
        });
      },
      remove(id) {
        commit({ ...cur(), people: cur().people.filter((p) => p.id !== id) });
      },
      addMany(list) {
        const added = list.map((f) => ({ log: [], ...f, id: uid(), createdAt: now() }) as Person);
        commit({ ...cur(), people: [...cur().people, ...added] });
      },
      setEventName(name) {
        commit({ ...cur(), eventName: name });
      },
      replaceAll(json) {
        const d = JSON.parse(json) as EventData;
        if (!d || !Array.isArray(d.people)) throw new Error('Not a Mini PEV Check backup file');
        commit(d);
      },
      clear() {
        commit(fresh());
      },
    };
  }, [ready, data, crew, crewName, commit]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
