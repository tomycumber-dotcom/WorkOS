/**
 * WorkOS v2.0 — Pure Analytics, Spotlight Highlighting & Monthly Heatmap Engine
 * Zero DOM dependencies: directly unit-testable in Node.js.
 */
(function (global) {
  const Schema = (typeof require === 'function' && typeof module !== 'undefined' && !global.WorkOSSchema)
    ? require('../core/schema.js')
    : global.WorkOSSchema;

  function formatMinutes(totalMin) {
    const m = Math.max(0, Math.round(Number(totalMin) || 0));
    if (m === 0) return '0د';
    const h = Math.floor(m / 60);
    const rem = m % 60;
    if (h === 0) return rem + 'د';
    if (rem === 0) return h + 'س';
    return h + 'س ' + rem + 'د';
  }

  function matchesSpotlight(entry, spotlight) {
    if (!spotlight || spotlight.type === 'none' || !spotlight.id) return true;
    if (!entry) return false;
    if (spotlight.type === 'activity') return entry.activityId === spotlight.id;
    if (spotlight.type === 'branch') return entry.branchId === spotlight.id;
    if (spotlight.type === 'item') return entry.itemId === spotlight.id;
    return true;
  }

  function getActivityUnitMin(state, activityId) {
    const a = (state.activities || []).find((x) => x.id === activityId);
    return a ? Math.max(1, Number(a.unitMin) || 15) : 15;
  }

  function getActivityWindowMinutes(state, activityId, dateKeys) {
    const set = new Set(dateKeys || []);
    const unit = getActivityUnitMin(state, activityId);
    let count = 0;
    (state.squares || []).forEach((q) => {
      if (q.activityId === activityId && set.has(q.date)) count++;
    });
    return count * unit;
  }

  function getWindowSummary(state, dateKeys) {
    const keys = Array.isArray(dateKeys) ? dateKeys : Schema.getRollingWindow(null, 7);
    const keySet = new Set(keys);
    const unitMap = new Map((state.activities || []).map((a) => [a.id, Math.max(1, Number(a.unitMin) || 15)]));

    let totalMinutes = 0;
    const activeDates = new Set();
    const byMode = {};

    (state.squares || []).forEach((q) => {
      if (!keySet.has(q.date)) return;
      const u = unitMap.get(q.activityId) || 15;
      totalMinutes += u;
      activeDates.add(q.date);
      const mk = q.modeId || 'unassigned';
      byMode[mk] = (byMode[mk] || 0) + u;
    });

    // Previous equal-length window for calm comparison delta
    const prevEnd = keys.length > 0 ? Schema.shiftDateKey(keys[0], -1) : Schema.toDateKey(new Date());
    const prevKeys = Schema.getRollingWindow(prevEnd, keys.length || 7);
    const prevSet = new Set(prevKeys);
    let prevMinutes = 0;
    (state.squares || []).forEach((q) => {
      if (!prevSet.has(q.date)) return;
      prevMinutes += (unitMap.get(q.activityId) || 15);
    });

    return {
      totalMinutes,
      formattedTotal: formatMinutes(totalMinutes),
      activeDays: activeDates.size,
      dailyAverage: keys.length ? Math.round(totalMinutes / keys.length) : 0,
      prevTotalMinutes: prevMinutes,
      deltaMinutes: totalMinutes - prevMinutes,
      byMode
    };
  }

  /**
   * Hierarchical breakdown: Activity -> Branch -> Item (+ mode split)
   */
  function getActivityBreakdown(state, activityId, dateKeys = null) {
    const act = (state.activities || []).find((x) => x.id === activityId);
    if (!act) return null;
    const unit = Math.max(1, Number(act.unitMin) || 15);
    const keySet = dateKeys ? new Set(dateKeys) : null;

    let totalMinutes = 0;
    const byMode = {};
    const branchTotals = new Map();
    const itemTotals = new Map();
    let unassignedMinutes = 0;

    (state.squares || []).forEach((q) => {
      if (q.activityId !== activityId) return;
      if (keySet && !keySet.has(q.date)) return;
      totalMinutes += unit;
      const mk = q.modeId || 'unassigned';
      byMode[mk] = (byMode[mk] || 0) + unit;

      if (q.branchId) {
        branchTotals.set(q.branchId, (branchTotals.get(q.branchId) || 0) + unit);
      } else {
        unassignedMinutes += unit;
      }
      if (q.itemId) {
        itemTotals.set(q.itemId, (itemTotals.get(q.itemId) || 0) + unit);
      }
    });

    const branches = (act.branches || []).map((b) => {
      const bm = branchTotals.get(b.id) || 0;
      const items = (b.items || []).map((it) => {
        const im = itemTotals.get(it.id) || 0;
        return {
          id: it.id,
          name: it.name,
          minutes: im,
          percent: totalMinutes ? Math.round((im / totalMinutes) * 100) : 0
        };
      });
      return {
        id: b.id,
        name: b.name,
        minutes: bm,
        percent: totalMinutes ? Math.round((bm / totalMinutes) * 100) : 0,
        items
      };
    });

    return {
      activityId: act.id,
      name: act.name,
      color: act.color,
      unitMin: unit,
      totalMinutes,
      formattedTotal: formatMinutes(totalMinutes),
      unassignedMinutes,
      byMode,
      branches
    };
  }

  /**
   * HabitKit-inspired long-range monthly 1:1 square heatmap matrix for an activity.
   * Returns { activityId, maxMinutes, totalMinutes, activeDays, cells: [{ date, minutes, level }] }
   */
  function getMonthlyHeatmap(state, activityId, monthsBack = 5, endDateKey = null) {
    const act = (state.activities || []).find((x) => x.id === activityId);
    const unit = act ? Math.max(1, Number(act.unitMin) || 15) : 15;
    const endKey = endDateKey || Schema.toDateKey(new Date());
    const days = Math.max(28, Math.round((Number(monthsBack) || 5) * 30.4));
    const dateKeys = Schema.getRollingWindow(endKey, days);

    const byDate = new Map();
    (state.squares || []).forEach((q) => {
      if (q.activityId !== activityId) return;
      byDate.set(q.date, (byDate.get(q.date) || 0) + unit);
    });

    // Include binary/counter logs gently if activity is binary/counter
    if (act && (act.trackType === 'binary' || act.trackType === 'counter')) {
      Object.keys(state.counters || {}).forEach((ck) => {
        if (!ck.startsWith(activityId + '|')) return;
        const d = ck.split('|')[1];
        const entry = state.counters[ck];
        if (entry && (entry.done || entry.value > 0)) {
          byDate.set(d, Math.max(byDate.get(d) || 0, entry.value || unit));
        }
      });
    }

    let maxMinutes = 0;
    let totalMinutes = 0;
    let activeDays = 0;
    dateKeys.forEach((dk) => {
      const val = byDate.get(dk) || 0;
      if (val > 0) activeDays++;
      totalMinutes += val;
      if (val > maxMinutes) maxMinutes = val;
    });

    const cells = dateKeys.map((dk) => {
      const val = byDate.get(dk) || 0;
      let level = 0;
      if (val > 0 && maxMinutes > 0) {
        const ratio = val / maxMinutes;
        if (ratio <= 0.25) level = 1;
        else if (ratio <= 0.50) level = 2;
        else if (ratio <= 0.75) level = 3;
        else level = 4;
      }
      return { date: dk, minutes: val, level };
    });

    return {
      activityId,
      maxMinutes,
      totalMinutes,
      formattedTotal: formatMinutes(totalMinutes),
      activeDays,
      days,
      cells
    };
  }

  const api = {
    formatMinutes,
    matchesSpotlight,
    getActivityUnitMin,
    getActivityWindowMinutes,
    getWindowSummary,
    getActivityBreakdown,
    getMonthlyHeatmap
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WorkOSAnalytics = api;
})(typeof window !== 'undefined' ? window : globalThis);
