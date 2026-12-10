/*
 * Data layer. For now everything is saved in this browser (localStorage).
 * When we move to a shared online database, only this file should need to change.
 */
const Store = (() => {
  const KEY = 'minipev.data.v1';
  let data = load();

  function fresh() {
    return { eventName: CONFIG.defaultEventName, people: [] };
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      return d && Array.isArray(d.people) ? d : fresh();
    } catch {
      return fresh();
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (err) {
      alert('Could not save — this device\'s storage may be full. Export a backup from Settings.');
      throw err;
    }
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const now = () => new Date().toISOString();
  function log(p, action) {
    (p.log ||= []).push({ at: now(), by: Session.crewName(), action });
  }

  return {
    all: () => data.people,
    get: (id) => data.people.find((p) => p.id === id),
    eventName: () => data.eventName,
    setEventName(name) {
      data.eventName = name;
      save();
    },
    add(fields) {
      const p = { id: uid(), createdAt: now(), ...fields, log: [] };
      log(p, 'Registered');
      data.people.push(p);
      save();
      return p;
    },
    update(id, changes, action) {
      const p = this.get(id);
      if (!p) return null;
      Object.assign(p, changes);
      if (action) log(p, action);
      save();
      return p;
    },
    remove(id) {
      data.people = data.people.filter((p) => p.id !== id);
      save();
    },
    addMany(list) {
      list.forEach((fields) => data.people.push({ id: uid(), createdAt: now(), log: [], ...fields }));
      save();
    },
    exportJSON: () => JSON.stringify(data, null, 2),
    importJSON(text) {
      const d = JSON.parse(text);
      if (!d || !Array.isArray(d.people)) throw new Error('Not a Mini PEV Check backup file');
      data = d;
      save();
    },
    clear() {
      data = fresh();
      save();
    },
  };
})();
