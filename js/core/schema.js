/* WorkOS Core — Schema (workos-v1), Helpers, Icons & Activity Types */
(function(G){
  'use strict';

  var SCHEMA_VERSION = 1;
  var DB_NAME = 'workos-db-v1';
  var LS_KEY = 'workos-state-v1';
  var UI_KEY = 'workos-ui-v1';

  var ACTIVITY_TYPES = [
    { id: 'work',     label: 'عمل / مهام', icon: '💼' },
    { id: 'project',  label: 'مشروع شخصي', icon: '✦' },
    { id: 'study',    label: 'دراسة / تعلّم', icon: '📖' },
    { id: 'creative', label: 'إبداع / كتابة', icon: '✎' },
    { id: 'health',   label: 'صحة / رياضة', icon: '🌿' },
    { id: 'personal', label: 'شخصي / عام', icon: '☕' }
  ];

  var PALETTE = [
    '#2563EB', '#059669', '#D97706', '#DC2626',
    '#7C3AED', '#0284C7', '#0D9488', '#DB2777',
    '#4F46E5', '#65A30D', '#EA580C', '#475569'
  ];

  var BLOCK_STATUS = {
    planned:     { label: 'مخطط',       cls: '' },
    in_progress: { label: 'قيد التنفيذ', cls: 'acc' },
    done:        { label: 'منجز',       cls: 'ok' },
    paused:      { label: 'متوقف',      cls: 'warn' },
    deferred:    { label: 'مؤجّل',      cls: 'dg' }
  };

  function uid(prefix){
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }
  function hexOk(c){
    return /^#[0-9a-fA-F]{6}$/.test(String(c || '').trim()) ? String(c).trim() : '#2563EB';
  }
  function safeUrl(u){
    var s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }
  function clamp(n, lo, hi){
    n = Number(n);
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  /* Clean empty starting state — zero forced sample data */
  function blankState(){
    return {
      v: SCHEMA_VERSION,
      createdAt: Date.now(),
      activities: [],   // { id, name, type, color, weeklyTargetMin, dailyTargetBlocks, notes, links[], subtasks[], archived, createdAt }
      blocks: [],       // { id, activityId, date, title, startTime, plannedMin, actualSec, pausedSec, status, output, notes, createdAt, updatedAt }
      marks: {},        // { "YYYY-MM-DD": { [activityId]: count } }  (fast marker highlighter ledger)
      flashcards: [],   // Optional SM-2 cards ONLY for activities with type === 'study'
      settings: {
        dailyGoalMin: 180,
        notif: false,
        lastBackupAt: 0,
        theme: 'ink',
        paper: 'dots',
        showQuote: true
      },
      legacyArchive: null
    };
  }

  function normalizeState(raw){
    var s = blankState();
    if (!raw || typeof raw !== 'object') return s;
    s.createdAt = Number(raw.createdAt) || Date.now();
    s.activities = (Array.isArray(raw.activities) ? raw.activities : [])
      .filter(function(a){ return a && a.id && a.name; })
      .map(function(a){
        return {
          id: String(a.id),
          name: String(a.name).slice(0, 80),
          type: ACTIVITY_TYPES.some(function(t){ return t.id === a.type; }) ? a.type : 'work',
          color: hexOk(a.color),
          weeklyTargetMin: clamp(a.weeklyTargetMin, 0, 10080),
          dailyTargetBlocks: clamp(a.dailyTargetBlocks || 3, 1, 12),
          notes: String(a.notes || ''),
          links: (Array.isArray(a.links) ? a.links : [])
            .filter(function(l){ return l && (l.title || l.url); })
            .map(function(l){ return { title: String(l.title || 'رابط'), url: safeUrl(l.url) }; }),
          subtasks: (Array.isArray(a.subtasks) ? a.subtasks : [])
            .filter(function(st){ return st && st.id && st.title; })
            .map(function(st){ return { id: String(st.id), title: String(st.title), done: !!st.done }; }),
          archived: !!a.archived,
          createdAt: Number(a.createdAt) || Date.now()
        };
      });

    var validActs = {};
    s.activities.forEach(function(a){ validActs[a.id] = true; });

    s.blocks = (Array.isArray(raw.blocks) ? raw.blocks : [])
      .filter(function(b){ return b && b.id && b.date && validActs[b.activityId]; })
      .map(function(b){
        return {
          id: String(b.id),
          activityId: String(b.activityId),
          date: String(b.date).slice(0, 10),
          title: String(b.title || 'جلسة عمل').slice(0, 120),
          startTime: /^\d{2}:\d{2}$/.test(String(b.startTime || '')) ? String(b.startTime) : '',
          plannedMin: clamp(b.plannedMin, 0, 720),
          actualSec: clamp(b.actualSec, 0, 86400),
          pausedSec: clamp(b.pausedSec, 0, 86400),
          status: BLOCK_STATUS[b.status] ? b.status : 'planned',
          output: String(b.output || ''),
          notes: String(b.notes || ''),
          createdAt: Number(b.createdAt) || Date.now(),
          updatedAt: Number(b.updatedAt) || Date.now()
        };
      });

    s.marks = {};
    if (raw.marks && typeof raw.marks === 'object'){
      Object.keys(raw.marks).forEach(function(day){
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
        var row = raw.marks[day];
        if (!row || typeof row !== 'object') return;
        var clean = {};
        Object.keys(row).forEach(function(aid){
          if (validActs[aid]){
            var c = clamp(row[aid], 0, 20);
            if (c > 0) clean[aid] = c;
          }
        });
        if (Object.keys(clean).length) s.marks[day] = clean;
      });
    }

    s.flashcards = (Array.isArray(raw.flashcards) ? raw.flashcards : [])
      .filter(function(f){ return f && f.id && f.front && validActs[f.activityId]; })
      .map(function(f){
        return {
          id: String(f.id),
          activityId: String(f.activityId),
          front: String(f.front),
          back: String(f.back || ''),
          reps: clamp(f.reps, 0, 999),
          interval: clamp(f.interval || 1, 1, 3650),
          ease: clamp(f.ease || 2.5, 1.3, 4.0),
          due: Number(f.due) || Date.now()
        };
      });

    var rs = raw.settings || {};
    s.settings = {
      dailyGoalMin: clamp(rs.dailyGoalMin != null ? rs.dailyGoalMin : 180, 15, 960),
      notif: !!rs.notif,
      lastBackupAt: Number(rs.lastBackupAt) || 0,
      theme: ['ink','sage','rose','amber','sky','lavender'].indexOf(rs.theme) >= 0 ? rs.theme : 'ink',
      paper: ['dots','ruled','grid','plain'].indexOf(rs.paper) >= 0 ? rs.paper : 'dots',
      showQuote: rs.showQuote !== false
    };
    s.legacyArchive = raw.legacyArchive || null;
    return s;
  }

  /* Safe Markdown Renderer (escapes HTML first) */
  function mdSafe(src){
    var raw = esc(src || '');
    var lines = raw.split(/\r?\n/), out = [], inUl = false;
    function closeUl(){ if (inUl){ out.push('</ul>'); inUl = false; } }
    function inline(t){
      return t
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/\*([^*]+)\*/g, '<i>$1</i>');
    }
    lines.forEach(function(ln){
      var h = ln.match(/^(#{1,3})\s+(.*)$/);
      if (h){ closeUl(); out.push('<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'); return; }
      var li = ln.match(/^\s*[-*]\s+(.*)$/);
      if (li){ if (!inUl){ out.push('<ul>'); inUl = true; } out.push('<li>' + inline(li[1]) + '</li>'); return; }
      closeUl();
      if (ln.trim()) out.push('<p>' + inline(ln) + '</p>');
    });
    closeUl();
    return out.join('');
  }

  /* Minimal crisp outline SVG icons */
  var ICONS = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="10" y1="4" x2="10" y2="20"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="20 6 9 17 4 12"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="9 18 15 12 9 6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 18 9 12 15 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="13.5" cy="6.5" r=".9" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".9" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".9" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".9" fill="currentColor"/><path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2v-.5a1.5 1.5 0 0 1 1.5-1.5H17a5 5 0 0 0 5-5A10 10 0 0 0 12 2z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>'
  };

  function icon(name){ return ICONS[name] || ''; }
  function typeIcon(id){ var f = ACTIVITY_TYPES.find(function(t){ return t.id === id; }); return f ? f.icon : '◦'; }
  function typeLabel(id){
    var f = ACTIVITY_TYPES.find(function(t){ return t.id === id; });
    return f ? f.label : 'عام';
  }

  G.WorkOSSchema = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    DB_NAME: DB_NAME,
    LS_KEY: LS_KEY,
    UI_KEY: UI_KEY,
    ACTIVITY_TYPES: ACTIVITY_TYPES,
    PALETTE: PALETTE,
    BLOCK_STATUS: BLOCK_STATUS,
    uid: uid,
    esc: esc,
    hexOk: hexOk,
    safeUrl: safeUrl,
    clamp: clamp,
    blankState: blankState,
    normalizeState: normalizeState,
    mdSafe: mdSafe,
    icon: icon,
    typeLabel: typeLabel,
    typeIcon: typeIcon
  };
})(typeof window !== 'undefined' ? window : globalThis);
