/* WorkOS Storage — IndexedDB Primary + LocalStorage Fallback + JSON/CSV Export */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var STORE = 'kv';
  var RECORD_KEY = 'main';
  var _dbPromise = null;

  function openDB(){
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise(function(resolve, reject){
      if (!G.indexedDB){ reject(new Error('IndexedDB unavailable')); return; }
      var req = G.indexedDB.open(S.DB_NAME, 1);
      req.onupgradeneeded = function(e){
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error); };
    });
    return _dbPromise;
  }

  async function load(){
    try {
      var db = await openDB();
      var val = await new Promise(function(resolve, reject){
        var tx = db.transaction(STORE, 'readonly');
        var r = tx.objectStore(STORE).get(RECORD_KEY);
        r.onsuccess = function(){ resolve(r.result || null); };
        r.onerror = function(){ reject(r.error); };
      });
      if (val) return S.normalizeState(val);
    } catch (e) { /* fallback below */ }
    try {
      var raw = G.localStorage.getItem(S.LS_KEY);
      if (raw) return S.normalizeState(JSON.parse(raw));
    } catch (e2) {}
    return null;
  }

  async function save(state){
    var json = JSON.stringify(state);
    try {
      if (json.length < 3.5 * 1024 * 1024){
        G.localStorage.setItem(S.LS_KEY, json);
      }
    } catch (e) {}
    try {
      var db = await openDB();
      await new Promise(function(resolve, reject){
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(state, RECORD_KEY);
        tx.oncomplete = resolve;
        tx.onerror = function(){ reject(tx.error); };
      });
    } catch (e2) {
      console.warn('WorkOS IndexedDB save failed', e2);
    }
    return json.length;
  }

  function downloadFile(filename, content, mime){
    var blob = new Blob([content], { type: mime || 'application/octet-stream' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  function exportJSON(state){
    var payload = JSON.stringify({ app: 'WorkOS', exportedAt: new Date().toISOString(), data: state }, null, 2);
    downloadFile('workos-backup-' + G.WorkOSTime.dateKey(new Date()) + '.json', payload, 'application/json;charset=utf-8');
  }

  function csvEsc(v){
    var s = String(v == null ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportBlocksCSV(state){
    var map = {};
    state.activities.forEach(function(a){ map[a.id] = a.name; });
    var rows = [['التاريخ', 'الوقت', 'النشاط', 'العنوان', 'المخطط (دقيقة)', 'الفعلي (دقيقة)', 'التوقف (دقيقة)', 'الحالة', 'المخرج / الإنجاز']];
    state.blocks.slice().sort(function(a, b){ return a.date.localeCompare(b.date); }).forEach(function(b){
      rows.push([
        b.date,
        b.startTime || '',
        map[b.activityId] || '',
        b.title,
        b.plannedMin,
        Math.round((b.actualSec || 0) / 60),
        Math.round((b.pausedSec || 0) / 60),
        (S.BLOCK_STATUS[b.status] || {}).label || b.status,
        b.output || ''
      ]);
    });
    var csv = '\uFEFF' + rows.map(function(r){ return r.map(csvEsc).join(','); }).join('\n');
    downloadFile('workos-blocks-' + G.WorkOSTime.dateKey(new Date()) + '.csv', csv, 'text/csv;charset=utf-8');
  }

  function estimateBytes(state){
    try { return JSON.stringify(state).length; } catch (e) { return 0; }
  }

  G.WorkOSDB = {
    load: load,
    save: save,
    exportJSON: exportJSON,
    exportBlocksCSV: exportBlocksCSV,
    estimateBytes: estimateBytes
  };
})(typeof window !== 'undefined' ? window : globalThis);
