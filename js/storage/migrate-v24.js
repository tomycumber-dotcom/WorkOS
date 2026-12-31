/**
 * WorkOS v2.0 — Optional Non-Destructive Legacy Importer (learn-os-v24)
 * Never deletes or mutates legacy storage; ignores legacy XP/gamification/SM-2 flashcards.
 */
(function (global) {
  const LEGACY_KEY = 'learn-os-v24';
  const Schema = (typeof require === 'function' && typeof module !== 'undefined' && !global.WorkOSSchema)
    ? require('../core/schema.js')
    : global.WorkOSSchema;

  function detectLegacyInStorage(storage) {
    try {
      const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      if (!s) return false;
      const raw = s.getItem(LEGACY_KEY);
      return Boolean(raw && raw.length > 2);
    } catch (_) {
      return false;
    }
  }

  /**
   * Migrates a parsed legacy v24 object into a WorkOS v2 state cleanly.
   * Returns { importedActivities, importedSquares, skippedCount, state }
   */
  function migrateLegacyObject(legacyData, targetState) {
    const state = Schema.normalizeState(targetState || Schema.createEmptyState());
    if (!legacyData || typeof legacyData !== 'object') {
      return { importedActivities: 0, importedSquares: 0, skippedCount: 0, state };
    }

    const subjMap = new Map(); // legacy id/name -> new activity.id
    let importedActivities = 0;
    let importedSquares = 0;
    let skippedCount = 0;

    // Ensure at least one default imported mode exists if legacy logs exist
    let defaultMode = state.modes.find((m) => m.scope === 'global');

    const subjects = Array.isArray(legacyData.subjects)
      ? legacyData.subjects
      : (Array.isArray(legacyData.items) ? legacyData.items : []);

    subjects.forEach((subj, idx) => {
      const name = String((subj && (subj.name || subj.title)) || '').trim();
      if (!name) { skippedCount++; return; }
      const existing = state.activities.find((a) => a.name === name);
      if (existing) {
        subjMap.set(subj.id || name, existing.id);
        subjMap.set(name, existing.id);
        return;
      }
      const act = Schema.createActivity({
        name,
        trackType: 'time',
        unitMin: 15,
        dailyCapacity: 4,
        color: (subj && subj.color) || '#2F6FEB',
        order: state.activities.length + idx
      });
      state.activities.push(act);
      subjMap.set(subj.id || name, act.id);
      subjMap.set(name, act.id);
      importedActivities++;
    });

    // Migrate logs / sessions / daily records into 15-min squares
    const logs = Array.isArray(legacyData.logs)
      ? legacyData.logs
      : (Array.isArray(legacyData.sessions) ? legacyData.sessions : []);

    if (logs.length > 0 && !defaultMode) {
      defaultMode = Schema.createSessionMode({
        name: 'جلسة مستوردة',
        color: '#CFE5F2',
        inkColor: '#3F708A',
        order: state.modes.length
      });
      state.modes.push(defaultMode);
    }

    const slotCounters = new Map(); // `${actId}|${date}` => nextSlot
    logs.forEach((log) => {
      if (!log || typeof log !== 'object') { skippedCount++; return; }
      const actId = subjMap.get(log.subjectId) || subjMap.get(log.subject) || subjMap.get(log.activityId);
      const dateStr = typeof log.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(log.date)
        ? log.date
        : (log.ts ? Schema.toDateKey(log.ts) : null);
      if (!actId || !dateStr) { skippedCount++; return; }

      const mins = Math.max(15, Number(log.minutes || log.min || (log.durationSec ? Math.round(log.durationSec / 60) : 15)) || 15);
      const count = Math.max(1, Math.round(mins / 15));
      const ck = actId + '|' + dateStr;
      let slot = slotCounters.get(ck) || 0;
      for (let i = 0; i < count; i++) {
        state.squares.push(Schema.createSquare({
          activityId: actId,
          date: dateStr,
          slotIndex: slot++,
          modeId: defaultMode.id,
          inputType: 'mouse',
          note: i === 0 ? String(log.note || '') : ''
        }));
        importedSquares++;
      }
      slotCounters.set(ck, slot);
    });

    return { importedActivities, importedSquares, skippedCount, state };
  }

  function migrateFromStorage(store, storage) {
    const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!s) throw new Error('التخزين المحلي غير متاح.');
    const raw = s.getItem(LEGACY_KEY);
    if (!raw) throw new Error('لم يتم العثور على بيانات learn-os-v24.');
    const parsed = JSON.parse(raw);
    const res = migrateLegacyObject(parsed, store.getState());
    store.importStateJson(JSON.stringify(res.state));
    return res;
  }

  const api = { LEGACY_KEY, detectLegacyInStorage, migrateLegacyObject, migrateFromStorage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WorkOSMigrateV24 = api;
})(typeof window !== 'undefined' ? window : globalThis);
