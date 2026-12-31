/**
 * WorkOS v2.0 — Local Persistence Store & State Actions
 * Clean separation from UI. Uses localStorage with safe fallback & JSON export/import.
 */
(function (global) {
  const STORAGE_KEY = 'workos-v2-state';
  const Schema = (typeof require === 'function' && typeof module !== 'undefined' && !global.WorkOSSchema)
    ? require('../core/schema.js')
    : global.WorkOSSchema;

  function createMemoryStorage() {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { map.set(k, String(v)); },
      removeItem: (k) => { map.delete(k); }
    };
  }

  function resolveStorage(customStorage) {
    if (customStorage) return customStorage;
    try {
      if (typeof localStorage !== 'undefined') {
        const probe = '__workos_probe__';
        localStorage.setItem(probe, '1');
        localStorage.removeItem(probe);
        return localStorage;
      }
    } catch (_) {}
    return createMemoryStorage();
  }

  function createStore(options = {}) {
    const storage = resolveStorage(options.storage);
    const key = options.storageKey || STORAGE_KEY;
    const listeners = new Set();

    let state = load();

    // Ephemeral UI selection state (never persisted inside core data)
    const session = {
      activeModeId: null,
      activeActivityId: null,
      activeBranchId: null,
      activeItemId: null,
      eraser: false,
      windowEndKey: Schema.toDateKey(new Date()),
      spotlight: { type: 'none', id: null } // type: 'none' | 'activity' | 'branch' | 'item'
    };

    function load() {
      try {
        const raw = storage.getItem(key);
        if (!raw) return Schema.createEmptyState();
        return Schema.normalizeState(JSON.parse(raw));
      } catch (_) {
        return Schema.createEmptyState();
      }
    }

    function persist() {
      state.updatedAt = Date.now();
      try {
        storage.setItem(key, JSON.stringify(state));
      } catch (_) {
        // Storage quota or restricted context
      }
    }

    function emit(reason) {
      listeners.forEach((fn) => {
        try { fn(state, session, reason); } catch (_) {}
      });
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function getState() { return state; }
    function getSession() { return session; }

    function mutate(fn, reason = 'update') {
      fn(state);
      persist();
      emit(reason);
      return state;
    }

    function setSession(patch, reason = 'session') {
      Object.assign(session, patch || {});
      emit(reason);
    }

    function toggleSpotlight(type, id) {
      if (!type || type === 'none' || (session.spotlight.type === type && session.spotlight.id === id)) {
        session.spotlight = { type: 'none', id: null };
      } else {
        session.spotlight = { type, id };
      }
      emit('spotlight');
    }

    // --- Domains ---
    function addDomain(data) {
      const dom = Schema.createDomain({ ...data, order: state.domains.length });
      mutate((s) => s.domains.push(dom), 'domain:add');
      return dom;
    }

    // --- Session Modes ---
    function addMode(data) {
      const mode = Schema.createSessionMode({ ...data, order: state.modes.length });
      mutate((s) => s.modes.push(mode), 'mode:add');
      if (!session.activeModeId) session.activeModeId = mode.id;
      return mode;
    }

    function updateMode(modeId, patch) {
      mutate((s) => {
        const m = s.modes.find((x) => x.id === modeId);
        if (!m) return;
        if (patch.name !== undefined) m.name = String(patch.name).trim() || m.name;
        if (patch.color !== undefined) m.color = String(patch.color);
        if (patch.inkColor !== undefined) m.inkColor = String(patch.inkColor);
        if (patch.hidden !== undefined) m.hidden = Boolean(patch.hidden);
        if (patch.order !== undefined) m.order = Number(patch.order) || 0;
      }, 'mode:update');
    }

    function deleteMode(modeId) {
      mutate((s) => {
        s.modes = s.modes.filter((m) => m.id !== modeId);
        if (session.activeModeId === modeId) {
          session.activeModeId = s.modes[0] ? s.modes[0].id : null;
        }
      }, 'mode:delete');
    }

    // --- Activities & Hierarchy ---
    function addActivity(data) {
      const act = Schema.createActivity({ ...data, order: state.activities.length });
      mutate((s) => s.activities.push(act), 'activity:add');
      return act;
    }

    function updateActivity(activityId, patch) {
      mutate((s) => {
        const a = s.activities.find((x) => x.id === activityId);
        if (!a) return;
        if (patch.name !== undefined) a.name = String(patch.name).trim() || a.name;
        if (patch.domainId !== undefined) a.domainId = patch.domainId || null;
        if (patch.unitMin !== undefined) a.unitMin = Math.max(1, Number(patch.unitMin) || a.unitMin);
        if (patch.dailyCapacity !== undefined) a.dailyCapacity = Math.max(1, Number(patch.dailyCapacity) || a.dailyCapacity);
        if (patch.color !== undefined) a.color = String(patch.color);
        if (patch.icon !== undefined) a.icon = String(patch.icon);
        if (patch.trackType !== undefined && ['time', 'counter', 'binary', 'project'].includes(patch.trackType)) {
          a.trackType = patch.trackType;
        }
      }, 'activity:update');
    }

    // Manual archiving ONLY — never auto-hides
    function archiveActivity(activityId) {
      mutate((s) => {
        const a = s.activities.find((x) => x.id === activityId);
        if (!a) return;
        a.archived = true;
        a.archivedAt = Date.now();
      }, 'activity:archive');
    }

    function restoreActivity(activityId) {
      mutate((s) => {
        const a = s.activities.find((x) => x.id === activityId);
        if (!a) return;
        a.archived = false;
        a.archivedAt = null;
      }, 'activity:restore');
    }

    function addBranch(activityId, name) {
      let created = null;
      mutate((s) => {
        const a = s.activities.find((x) => x.id === activityId);
        if (!a) return;
        created = Schema.createBranch({ name, order: a.branches.length });
        a.branches.push(created);
      }, 'branch:add');
      return created;
    }

    function addItem(activityId, branchId, name) {
      let created = null;
      mutate((s) => {
        const a = s.activities.find((x) => x.id === activityId);
        if (!a) return;
        const b = a.branches.find((x) => x.id === branchId);
        if (!b) return;
        created = Schema.createItem({ name, order: b.items.length });
        b.items.push(created);
      }, 'item:add');
      return created;
    }

    // --- Squares (Paint / Replace / Erase) ---
    function setSquare({ activityId, date, slotIndex, modeId, branchId = null, itemId = null, inputType = 'touch' }) {
      let result = null;
      mutate((s) => {
        const idx = s.squares.findIndex(
          (q) => q.activityId === activityId && q.date === date && q.slotIndex === slotIndex
        );
        if (idx >= 0) {
          const existing = s.squares[idx];
          // Tapping same mode erases cleanly (fast toggle)
          if (!modeId || existing.modeId === modeId && existing.branchId === (branchId || null) && existing.itemId === (itemId || null)) {
            s.squares.splice(idx, 1);
            result = null;
            return;
          }
          existing.modeId = modeId;
          existing.branchId = branchId || null;
          existing.itemId = itemId || null;
          existing.inputType = inputType || existing.inputType;
          result = existing;
        } else if (modeId) {
          const sq = Schema.createSquare({ activityId, date, slotIndex, modeId, branchId, itemId, inputType });
          s.squares.push(sq);
          result = sq;
        }
      }, 'square:set');
      return result;
    }

    function eraseSquare(activityId, date, slotIndex) {
      mutate((s) => {
        s.squares = s.squares.filter(
          (q) => !(q.activityId === activityId && q.date === date && q.slotIndex === slotIndex)
        );
      }, 'square:erase');
    }

    function setSquareNote(squareId, note) {
      mutate((s) => {
        const sq = s.squares.find((q) => q.id === squareId);
        if (sq) sq.note = String(note || '');
      }, 'square:note');
    }

    // --- Counters & Quiet Notes ---
    function setCounter(activityId, date, patch) {
      const ck = activityId + '|' + date;
      mutate((s) => {
        const prev = s.counters[ck] || { value: 0, done: false, note: '' };
        s.counters[ck] = {
          value: patch.value !== undefined ? Math.max(0, Number(patch.value) || 0) : prev.value,
          done: patch.done !== undefined ? Boolean(patch.done) : prev.done,
          note: patch.note !== undefined ? String(patch.note) : prev.note
        };
      }, 'counter:set');
    }

    function setDayNote(date, text) {
      mutate((s) => { s.notes.day[date] = String(text || ''); }, 'note:day');
    }

    function setActivityWeekNote(activityId, endDateKey, text) {
      mutate((s) => { s.notes.activityWeek[activityId + '|' + endDateKey] = String(text || ''); }, 'note:week');
    }

    // --- Tasks ---
    function addTask(data) {
      const t = Schema.createTask(data);
      mutate((s) => s.tasks.push(t), 'task:add');
      return t;
    }

    function toggleTask(taskId) {
      mutate((s) => {
        const t = s.tasks.find((x) => x.id === taskId);
        if (t) t.done = !t.done;
      }, 'task:toggle');
    }

    function deleteTask(taskId) {
      mutate((s) => { s.tasks = s.tasks.filter((x) => x.id !== taskId); }, 'task:delete');
    }

    // --- Export / Import ---
    function exportStateJson() {
      return JSON.stringify(state, null, 2);
    }

    function importStateJson(jsonString) {
      const parsed = JSON.parse(String(jsonString || ''));
      state = Schema.normalizeState(parsed);
      persist();
      emit('state:import');
      return state;
    }

    function resetAll() {
      state = Schema.createEmptyState();
      persist();
      emit('state:reset');
    }

    return {
      subscribe,
      getState,
      getSession,
      setSession,
      toggleSpotlight,
      mutate,
      addDomain,
      addMode,
      updateMode,
      deleteMode,
      addActivity,
      updateActivity,
      archiveActivity,
      restoreActivity,
      addBranch,
      addItem,
      setSquare,
      eraseSquare,
      setSquareNote,
      setCounter,
      setDayNote,
      setActivityWeekNote,
      addTask,
      toggleTask,
      deleteTask,
      exportStateJson,
      importStateJson,
      resetAll
    };
  }

  const api = { STORAGE_KEY, createStore, createMemoryStorage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WorkOSStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
