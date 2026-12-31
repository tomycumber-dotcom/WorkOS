/* WorkOS Core — Time Math (Planned vs Actual vs Paused strictly separated) */
(function(G){
  'use strict';

  var DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function pad2(n){ return n < 10 ? '0' + n : String(n); }

  function dateKey(d){
    var dt = d instanceof Date ? d : new Date(d);
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate());
  }

  function parseDateKey(k){
    var p = String(k || '').split('-').map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  }

  function addDays(k, delta){
    var d = parseDateKey(k);
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }

  /* Week starts on Saturday (common Arabic workweek) */
  function weekStartKey(k){
    var d = parseDateKey(k);
    var day = d.getDay(); // 0=Sun .. 6=Sat
    var back = (day + 1) % 7;
    d.setDate(d.getDate() - back);
    return dateKey(d);
  }

  function weekKeys(k){
    var start = weekStartKey(k);
    var out = [];
    for (var i = 0; i < 7; i++) out.push(addDays(start, i));
    return out;
  }

  function dayName(k){
    return DAY_NAMES[parseDateKey(k).getDay()];
  }

  function formatDateAR(k){
    try {
      return new Intl.DateTimeFormat('ar', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDateKey(k));
    } catch (e) {
      return k;
    }
  }

  function formatShortDate(k){
    var d = parseDateKey(k);
    return d.getDate() + '/' + (d.getMonth() + 1);
  }

  function formatMin(min){
    min = Math.max(0, Math.round(Number(min) || 0));
    if (min === 0) return '0 د';
    var h = Math.floor(min / 60);
    var m = min % 60;
    if (h === 0) return m + ' د';
    if (m === 0) return h + ' س';
    return h + ' س ' + m + ' د';
  }

  function formatClockSec(sec){
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return (h > 0 ? pad2(h) + ':' : '') + pad2(m) + ':' + pad2(s);
  }

  /* Pure aggregation — NEVER mixes planned with actual or paused */
  function summarizeBlocks(blocks){
    var plannedMin = 0, actualSec = 0, pausedSec = 0, completed = 0;
    var list = Array.isArray(blocks) ? blocks : [];
    for (var i = 0; i < list.length; i++){
      var b = list[i];
      plannedMin += Number(b.plannedMin) || 0;
      actualSec += Number(b.actualSec) || 0;
      pausedSec += Number(b.pausedSec) || 0;
      if (b.status === 'done') completed++;
    }
    var total = list.length;
    var completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      plannedMin: plannedMin,
      actualMin: Math.round(actualSec / 60),
      actualSec: actualSec,
      pausedMin: Math.round(pausedSec / 60),
      pausedSec: pausedSec,
      total: total,
      completed: completed,
      completionRate: completionRate
    };
  }

  G.WorkOSTime = {
    pad2: pad2,
    dateKey: dateKey,
    parseDateKey: parseDateKey,
    addDays: addDays,
    weekStartKey: weekStartKey,
    weekKeys: weekKeys,
    dayName: dayName,
    formatDateAR: formatDateAR,
    formatShortDate: formatShortDate,
    formatMin: formatMin,
    formatClockSec: formatClockSec,
    summarizeBlocks: summarizeBlocks
  };
})(typeof window !== 'undefined' ? window : globalThis);
