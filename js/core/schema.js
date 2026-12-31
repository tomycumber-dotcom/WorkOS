/**
 * WorkOS v2.0 — Core Data Schema & Safe Factories
 * Pure data layer: zero DOM dependencies, zero hardcoded study-only labels,
 * zero gamification / XP / SM-2 flashcards.
 */
(function (global) {
  const SCHEMA_VERSION = 2;

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    const ts = Date.now().toString(36).slice(-5);
    return (prefix || 'id') + '_' + ts + '_' + rand;
  }

  function toDateKey(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseDateKey(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  }

  function shiftDateKey(key, deltaDays) {
    const d = parseDateKey(key);
    d.setDate(d.getDate() + Number(deltaDays || 0));
    return toDateKey(d);
  }

  function getRollingWindow(endDateKey, days) {
    const count = Math.max(1, Number(days) || 7);
    const endKey = endDateKey || toDateKey(new Date());
    const out = [];
    for (let i = count - 1; i >= 0; i--) {
      out.push(shiftDateKey(endKey, -i));
    }
    return out;
  }

  function createDomain({ name, icon = 'folder', order = 0 } = {}) {
    return {
      id: uid('dom'),
      name: String(name || '').trim() || 'مجال جديد',
      icon: String(icon || 'folder'),
      order: Number(order) || 0,
      createdAt: Date.now()
    };
  }

  function createSessionMode({
    name,
    color = '#CFE5F2',
    inkColor = '#3F708A',
    scope = 'global',
    scopeId = null,
    order = 0,
    hidden = false
  } = {}) {
    const validScope = (scope === 'domain' || scope === 'activity') ? scope : 'global';
    return {
      id: uid('mode'),
      name: String(name || '').trim() || 'نوع جلسة',
      color: String(color || '#CFE5F2'),
      inkColor: String(inkColor || '#3F708A'),
      scope: validScope,
      scopeId: validScope === 'global' ? null : (scopeId || null),
      order: Number(order) || 0,
      hidden: Boolean(hidden),
      createdAt: Date.now()
    };
  }

  /**
   * Optional starter modes preset — NEVER auto-forced unless user clicks it.
   */
  function createStarterModesPreset() {
    return [
      createSessionMode({ name: 'تعلّم', color: '#CFE5F2', inkColor: '#3F708A', order: 0 }),
      createSessionMode({ name: 'تطبيق', color: '#D3EBDC', inkColor: '#3E7555', order: 1 }),
      createSessionMode({ name: 'مراجعة', color: '#F3D5E1', inkColor: '#8B4D68', order: 2 })
    ];
  }

  function createItem({ name, order = 0, done = false } = {}) {
    return {
      id: uid('item'),
      name: String(name || '').trim() || 'عنصر فرعي',
      order: Number(order) || 0,
      done: Boolean(done),
      createdAt: Date.now()
    };
  }

  function createBranch({ name, order = 0, items = [] } = {}) {
    return {
      id: uid('br'),
      name: String(name || '').trim() || 'فرع جديد',
      order: Number(order) || 0,
      items: Array.isArray(items) ? items.map((it, idx) => createItem({ ...it, order: idx })) : [],
      createdAt: Date.now()
    };
  }

  function createActivity({
    name,
    domainId = null,
    trackType = 'time',
    unitMin = 15,
    dailyCapacity = 4,
    color = '#2F6FEB',
    icon = 'grid',
    order = 0,
    branches = []
  } = {}) {
    const allowedTrack = ['time', 'counter', 'binary', 'project'].includes(trackType) ? trackType : 'time';
    return {
      id: uid('act'),
      name: String(name || '').trim() || 'نشاط جديد',
      domainId: domainId || null,
      trackType: allowedTrack,
      unitMin: Math.max(1, Number(unitMin) || 15),
      dailyCapacity: Math.max(1, Number(dailyCapacity) || 4),
      color: String(color || '#2F6FEB'),
      icon: String(icon || 'grid'),
      order: Number(order) || 0,
      archived: false,
      archivedAt: null,
      branches: Array.isArray(branches) ? branches.map((b, idx) => createBranch({ ...b, order: idx })) : [],
      createdAt: Date.now()
    };
  }

  function createSquare({
    activityId,
    date,
    slotIndex = 0,
    modeId,
    branchId = null,
    itemId = null,
    inputType = 'touch',
    note = ''
  } = {}) {
    const safeInput = ['pen', 'touch', 'mouse'].includes(inputType) ? inputType : 'touch';
    return {
      id: uid('sq'),
      activityId: String(activityId || ''),
      date: date || toDateKey(new Date()),
      slotIndex: Math.max(0, Number(slotIndex) || 0),
      modeId: modeId || null,
      branchId: branchId || null,
      itemId: itemId || null,
      inputType: safeInput,
      note: String(note || ''),
      createdAt: Date.now()
    };
  }

  function createTask({
    title,
    dueDate = null,
    activityId = null,
    branchId = null,
    itemId = null,
    done = false
  } = {}) {
    return {
      id: uid('task'),
      title: String(title || '').trim() || 'مهمة',
      dueDate: dueDate || null,
      activityId: activityId || null,
      branchId: branchId || null,
      itemId: itemId || null,
      done: Boolean(done),
      createdAt: Date.now()
    };
  }

  function createEmptyState() {
    return {
      version: SCHEMA_VERSION,
      domains: [],
      modes: [],
      activities: [],
      squares: [],
      counters: {},     // key: `${activityId}|${date}` => { value: number, done: boolean, note: string }
      notes: {
        day: {},        // key: YYYY-MM-DD => string
        activityWeek: {} // key: `${activityId}|${endDateKey}` => string
      },
      tasks: [],
      todayPanel: {
        mediaType: 'none', // 'none' | 'image' | 'video' | 'audio'
        mediaData: '',
        mediaName: '',
        countdownTitle: '',
        countdownTarget: '',
        showClock: true
      },
      stickers: [],
      settings: {
        theme: 'light',
        fonts: { headingId: 'amiri', uiId: 'readex', monoId: 'jetbrains' },
        showDomains: false,
        showStickers: true,
        windowDays: 7,
        sidebarCollapsed: false
      },
      updatedAt: Date.now()
    };
  }

  function normalizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    const merged = {
      ...base,
      version: SCHEMA_VERSION,
      domains: Array.isArray(raw.domains) ? raw.domains.filter((d) => d && d.id && d.name) : [],
      modes: Array.isArray(raw.modes) ? raw.modes.filter((m) => m && m.id && m.name) : [],
      activities: Array.isArray(raw.activities)
        ? raw.activities.filter((a) => a && a.id && a.name).map((a) => ({
            ...a,
            domainId: a.domainId || null,
            trackType: ['time', 'counter', 'binary', 'project'].includes(a.trackType) ? a.trackType : 'time',
            unitMin: Math.max(1, Number(a.unitMin) || 15),
            dailyCapacity: Math.max(1, Number(a.dailyCapacity) || 4),
            archived: Boolean(a.archived),
            archivedAt: a.archivedAt || null,
            branches: Array.isArray(a.branches)
              ? a.branches.filter((b) => b && b.id).map((b) => ({
                  ...b,
                  items: Array.isArray(b.items) ? b.items.filter((it) => it && it.id) : []
                }))
              : []
          }))
        : [],
      squares: Array.isArray(raw.squares)
        ? raw.squares.filter((s) => s && s.id && s.activityId && s.date)
        : [],
      counters: (raw.counters && typeof raw.counters === 'object') ? { ...raw.counters } : {},
      notes: {
        day: (raw.notes && raw.notes.day && typeof raw.notes.day === 'object') ? { ...raw.notes.day } : {},
        activityWeek: (raw.notes && raw.notes.activityWeek && typeof raw.notes.activityWeek === 'object')
          ? { ...raw.notes.activityWeek }
          : {}
      },
      tasks: Array.isArray(raw.tasks) ? raw.tasks.filter((t) => t && t.id && t.title) : [],
      todayPanel: {
        ...base.todayPanel,
        ...(raw.todayPanel && typeof raw.todayPanel === 'object' ? raw.todayPanel : {})
      },
      stickers: Array.isArray(raw.stickers) ? raw.stickers.filter((st) => st && st.id) : [],
      settings: {
        ...base.settings,
        ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
        fonts: {
          ...base.settings.fonts,
          ...(raw.settings && raw.settings.fonts ? raw.settings.fonts : {})
        }
      },
      updatedAt: Number(raw.updatedAt) || Date.now()
    };
    return merged;
  }

  /**
   * Returns modes visible for a given activity (global + matching domain + matching activity).
   */
  function getModesForActivity(state, activity) {
    const modes = (state && Array.isArray(state.modes)) ? state.modes : [];
    return modes
      .filter((m) => {
        if (m.hidden) return false;
        if (m.scope === 'global') return true;
        if (!activity) return false;
        if (m.scope === 'domain' && m.scopeId && m.scopeId === activity.domainId) return true;
        if (m.scope === 'activity' && m.scopeId === activity.id) return true;
        return false;
      })
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  const api = {
    SCHEMA_VERSION,
    uid,
    toDateKey,
    parseDateKey,
    shiftDateKey,
    getRollingWindow,
    createDomain,
    createSessionMode,
    createStarterModesPreset,
    createItem,
    createBranch,
    createActivity,
    createSquare,
    createTask,
    createEmptyState,
    normalizeState,
    getModesForActivity
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WorkOSSchema = api;
})(typeof window !== 'undefined' ? window : globalThis);
