/* WorkOS Domain Engine — State Mutations, Live Timer, Undo, Search & Aggregations */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var T = G.WorkOSTime;

  var state = S.blankState();
  var ui = {
    view: 'today',         // today | activities | analytics | settings
    todayMode: 'blocks',   // blocks | week (H-02 hybrid toggle)
    selectedDate: T.dateKey(new Date()),
    filterActivityId: '',
    analyticsRange: 7,     // 7 | 30 | 90
    drawer: null,          // { kind: 'activity'|'block', id }
    timer: {
      blockId: null,
      status: 'idle',      // idle | running | paused
      startedAt: 0,
      pausedAt: 0
    }
  };
  var undoStack = [];
  var saveTimer = null;
  var listeners = [];

  function subscribe(fn){ listeners.push(fn); }
  function emit(){ listeners.forEach(function(fn){ fn(state, ui); }); }

  function persistUI(){
    try {
      G.localStorage.setItem(S.UI_KEY, JSON.stringify({
        view: ui.view,
        todayMode: ui.todayMode,
        timer: ui.timer
      }));
    } catch (e) {}
  }

  function restoreUI(){
    try {
      var raw = G.localStorage.getItem(S.UI_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed.view) ui.view = parsed.view;
      if (parsed.todayMode === 'blocks' || parsed.todayMode === 'week') ui.todayMode = parsed.todayMode;
      if (parsed.timer && parsed.timer.blockId && findBlock(parsed.timer.blockId)){
        ui.timer = parsed.timer;
      }
    } catch (e) {}
  }

  function scheduleSave(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){ G.WorkOSDB.save(state); }, 180);
  }

  function snapshot(){
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 20) undoStack.shift();
  }

  function undo(){
    if (!undoStack.length) return false;
    state = S.normalizeState(JSON.parse(undoStack.pop()));
    scheduleSave();
    emit();
    return true;
  }

  /* Selectors */
  function findActivity(id){
    return state.activities.find(function(a){ return a.id === id; }) || null;
  }
  function activeActivities(){
    return state.activities.filter(function(a){ return !a.archived; });
  }
  function findBlock(id){
    return state.blocks.find(function(b){ return b.id === id; }) || null;
  }
  function blocksForDate(dk){
    return state.blocks
      .filter(function(b){
        return b.date === dk && (!ui.filterActivityId || b.activityId === ui.filterActivityId);
      })
      .sort(function(a, b){
        if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
        if (a.startTime) return -1;
        if (b.startTime) return 1;
        return a.createdAt - b.createdAt;
      });
  }

  function liveBlockElapsedSec(b){
    if (!b) return 0;
    var base = Number(b.actualSec) || 0;
    if (ui.timer.blockId === b.id && ui.timer.status === 'running' && ui.timer.startedAt){
      return base + Math.max(0, Math.floor((Date.now() - ui.timer.startedAt) / 1000));
    }
    return base;
  }

  function liveBlockPausedSec(b){
    if (!b) return 0;
    var base = Number(b.pausedSec) || 0;
    if (ui.timer.blockId === b.id && ui.timer.status === 'paused' && ui.timer.pausedAt){
      return base + Math.max(0, Math.floor((Date.now() - ui.timer.pausedAt) / 1000));
    }
    return base;
  }

  /* Activity CRUD */
  function createActivity(data){
    snapshot();
    var act = {
      id: S.uid('act'),
      name: String(data.name || 'نشاط جديد').trim().slice(0, 80),
      type: data.type || 'work',
      color: S.hexOk(data.color || S.PALETTE[state.activities.length % S.PALETTE.length]),
      weeklyTargetMin: S.clamp(data.weeklyTargetMin || 0, 0, 10080),
      dailyTargetBlocks: S.clamp(data.dailyTargetBlocks || 3, 1, 12),
      notes: '',
      links: [],
      subtasks: [],
      archived: false,
      createdAt: Date.now()
    };
    state.activities.push(act);
    scheduleSave(); emit();
    return act;
  }

  function updateActivity(id, patch){
    var a = findActivity(id);
    if (!a) return;
    snapshot();
    Object.assign(a, patch);
    a.color = S.hexOk(a.color);
    scheduleSave(); emit();
  }

  function deleteActivity(id){
    snapshot();
    if (ui.timer.blockId){
      var tb = findBlock(ui.timer.blockId);
      if (tb && tb.activityId === id) resetTimer();
    }
    state.activities = state.activities.filter(function(a){ return a.id !== id; });
    state.blocks = state.blocks.filter(function(b){ return b.activityId !== id; });
    state.flashcards = state.flashcards.filter(function(f){ return f.activityId !== id; });
    Object.keys(state.marks).forEach(function(dk){
      delete state.marks[dk][id];
      if (!Object.keys(state.marks[dk]).length) delete state.marks[dk];
    });
    if (ui.filterActivityId === id) ui.filterActivityId = '';
    if (ui.drawer && ui.drawer.kind === 'activity' && ui.drawer.id === id) ui.drawer = null;
    scheduleSave(); emit();
  }

  /* Time Block CRUD */
  function createBlock(data){
    if (!data.activityId && activeActivities().length){
      data.activityId = activeActivities()[0].id;
    }
    if (!data.activityId) return null;
    snapshot();
    var blk = {
      id: S.uid('blk'),
      activityId: data.activityId,
      date: data.date || ui.selectedDate,
      title: String(data.title || 'مربع عمل').trim().slice(0, 120),
      startTime: data.startTime || '',
      plannedMin: S.clamp(data.plannedMin != null ? data.plannedMin : 45, 0, 720),
      actualSec: 0,
      pausedSec: 0,
      status: 'planned',
      output: '',
      notes: '',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    state.blocks.push(blk);
    scheduleSave(); emit();
    return blk;
  }

  function updateBlock(id, patch){
    var b = findBlock(id);
    if (!b) return;
    snapshot();
    Object.assign(b, patch);
    b.updatedAt = Date.now();
    scheduleSave(); emit();
  }

  function adjustBlockMin(id, delta, field){
    var b = findBlock(id);
    if (!b) return;
    if (field === 'actual'){
      b.actualSec = S.clamp((Number(b.actualSec) || 0) + delta * 60, 0, 86400);
    } else {
      b.plannedMin = S.clamp((Number(b.plannedMin) || 0) + delta, 0, 720);
    }
    b.updatedAt = Date.now();
    scheduleSave(); emit();
  }

  function deleteBlock(id){
    snapshot();
    if (ui.timer.blockId === id) resetTimer();
    state.blocks = state.blocks.filter(function(b){ return b.id !== id; });
    if (ui.drawer && ui.drawer.kind === 'block' && ui.drawer.id === id) ui.drawer = null;
    scheduleSave(); emit();
  }

  /* Live Timer Controls — strictly tracks actual vs paused */
  function commitActiveTimer(){
    if (!ui.timer.blockId) return;
    var b = findBlock(ui.timer.blockId);
    if (!b) { ui.timer = { blockId: null, status: 'idle', startedAt: 0, pausedAt: 0 }; return; }
    var now = Date.now();
    if (ui.timer.status === 'running' && ui.timer.startedAt){
      b.actualSec = (Number(b.actualSec) || 0) + Math.max(0, Math.floor((now - ui.timer.startedAt) / 1000));
      ui.timer.startedAt = 0;
    } else if (ui.timer.status === 'paused' && ui.timer.pausedAt){
      b.pausedSec = (Number(b.pausedSec) || 0) + Math.max(0, Math.floor((now - ui.timer.pausedAt) / 1000));
      ui.timer.pausedAt = 0;
    }
    b.updatedAt = now;
  }

  function resetTimer(){
    ui.timer = { blockId: null, status: 'idle', startedAt: 0, pausedAt: 0 };
    persistUI();
  }

  function startBlock(id){
    var b = findBlock(id);
    if (!b) return;
    if (ui.timer.blockId && ui.timer.blockId !== id){
      commitActiveTimer();
      var prev = findBlock(ui.timer.blockId);
      if (prev && prev.status === 'in_progress') prev.status = 'paused';
    }
    if (ui.timer.blockId === id && ui.timer.status === 'paused'){
      commitActiveTimer();
    }
    ui.timer = { blockId: id, status: 'running', startedAt: Date.now(), pausedAt: 0 };
    b.status = 'in_progress';
    b.updatedAt = Date.now();
    scheduleSave(); persistUI(); emit();
  }

  function pauseBlock(id){
    if (ui.timer.blockId !== id || ui.timer.status !== 'running') return;
    var b = findBlock(id);
    commitActiveTimer();
    ui.timer.status = 'paused';
    ui.timer.pausedAt = Date.now();
    if (b) b.status = 'paused';
    scheduleSave(); persistUI(); emit();
  }

  function completeBlock(id, outputText){
    var b = findBlock(id);
    if (!b) return;
    if (ui.timer.blockId === id){
      commitActiveTimer();
      resetTimer();
    }
    b.status = 'done';
    if (typeof outputText === 'string' && outputText.trim()) b.output = outputText.trim();
    b.updatedAt = Date.now();
    scheduleSave(); emit();
  }

  /* Marker Highlighter Weekly Ledger */
  function toggleMark(dk, activityId, targetIdx){
    if (!state.marks[dk]) state.marks[dk] = {};
    var cur = Number(state.marks[dk][activityId]) || 0;
    var next = (targetIdx + 1 === cur) ? targetIdx : (targetIdx + 1);
    if (next <= 0) delete state.marks[dk][activityId];
    else state.marks[dk][activityId] = Math.min(20, next);
    if (!Object.keys(state.marks[dk]).length) delete state.marks[dk];
    scheduleSave(); emit();
  }

  function clearMark(dk, activityId){
    if (!state.marks[dk]) return;
    delete state.marks[dk][activityId];
    if (!Object.keys(state.marks[dk]).length) delete state.marks[dk];
    scheduleSave(); emit();
  }

  /* Analytics Aggregations (exact range) */
  function analyticsSummary(rangeDays){
    var today = T.dateKey(new Date());
    var keys = [];
    for (var i = rangeDays - 1; i >= 0; i--) keys.push(T.addDays(today, -i));
    var keySet = {};
    keys.forEach(function(k){ keySet[k] = true; });

    var byDay = {};
    keys.forEach(function(k){ byDay[k] = { plannedMin: 0, actualSec: 0, done: 0, total: 0 }; });
    var byAct = {};

    state.blocks.forEach(function(b){
      if (!keySet[b.date]) return;
      var d = byDay[b.date];
      d.plannedMin += Number(b.plannedMin) || 0;
      d.actualSec += Number(b.actualSec) || 0;
      d.total += 1;
      if (b.status === 'done') d.done += 1;

      if (!byAct[b.activityId]) byAct[b.activityId] = { plannedMin: 0, actualSec: 0, done: 0, total: 0 };
      byAct[b.activityId].plannedMin += Number(b.plannedMin) || 0;
      byAct[b.activityId].actualSec += Number(b.actualSec) || 0;
      byAct[b.activityId].total += 1;
      if (b.status === 'done') byAct[b.activityId].done += 1;
    });

    var totals = T.summarizeBlocks(state.blocks.filter(function(b){ return keySet[b.date]; }));
    return { keys: keys, byDay: byDay, byAct: byAct, totals: totals };
  }

  async function init(){
    var saved = await G.WorkOSDB.load();
    state = saved || S.blankState();
    restoreUI();
    emit();
  }

  function replaceState(newState){
    resetTimer();
    state = S.normalizeState(newState);
    G.WorkOSDB.save(state);
    emit();
  }

  G.WorkOSEngine = {
    getState: function(){ return state; },
    getUI: function(){ return ui; },
    subscribe: subscribe,
    emit: emit,
    persistUI: persistUI,
    scheduleSave: scheduleSave,
    init: init,
    replaceState: replaceState,
    undo: undo,
    findActivity: findActivity,
    activeActivities: activeActivities,
    findBlock: findBlock,
    blocksForDate: blocksForDate,
    liveBlockElapsedSec: liveBlockElapsedSec,
    liveBlockPausedSec: liveBlockPausedSec,
    createActivity: createActivity,
    updateActivity: updateActivity,
    deleteActivity: deleteActivity,
    createBlock: createBlock,
    updateBlock: updateBlock,
    adjustBlockMin: adjustBlockMin,
    deleteBlock: deleteBlock,
    startBlock: startBlock,
    pauseBlock: pauseBlock,
    completeBlock: completeBlock,
    toggleMark: toggleMark,
    clearMark: clearMark,
    analyticsSummary: analyticsSummary
  };
})(typeof window !== 'undefined' ? window : globalThis);
