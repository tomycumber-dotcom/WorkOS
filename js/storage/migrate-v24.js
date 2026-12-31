/* WorkOS Migration — Non-destructive converter from legacy learn-os-v24 backups */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;

  function isLegacyV24(obj){
    return !!(obj && typeof obj === 'object' && Array.isArray(obj.spaces) && !Array.isArray(obj.activities));
  }

  function mapSpaceType(t){
    if (t === 'academic' || t === 'language' || t === 'certificate') return 'study';
    if (t === 'project') return 'project';
    if (t === 'skill') return 'creative';
    return 'personal';
  }

  function convertV24(legacy){
    var out = S.blankState();
    var subToAct = {};

    (legacy.spaces || []).forEach(function(sp){
      var aType = mapSpaceType(sp.type);
      (sp.subjects || []).forEach(function(sub){
        var aid = S.uid('act');
        subToAct[sub.id] = aid;
        var subtasks = [];
        var noteParts = [];
        (sub.chapters || []).forEach(function(ch){
          if (ch.notes) noteParts.push('### ' + ch.name + '\n' + ch.notes);
          (ch.lessons || []).forEach(function(ls){
            subtasks.push({ id: S.uid('st'), title: ch.name + ' — ' + ls.name, done: ls.mastery === 'mastered' || ls.mastery === 'good' });
            if (ls.notes) noteParts.push('**' + ls.name + '**: ' + ls.notes);
          });
        });
        out.activities.push({
          id: aid,
          name: String(sub.name || 'نشاط').slice(0, 80),
          type: aType,
          color: S.hexOk(sub.color || sp.color),
          weeklyTargetMin: Math.round(((sub.minutes || 60) * 5)),
          dailyTargetBlocks: 3,
          notes: noteParts.join('\n\n'),
          links: [],
          subtasks: subtasks,
          archived: sp.status === 'done',
          createdAt: Date.now()
        });
      });
    });

    /* Convert legacy days squares -> lightweight marker ledger */
    var days = legacy.days || {};
    Object.keys(days).forEach(function(dk){
      var row = days[dk];
      if (!row || typeof row !== 'object') return;
      Object.keys(row).forEach(function(oldSubId){
        var aid = subToAct[oldSubId];
        if (!aid) return;
        var arr = Array.isArray(row[oldSubId]) ? row[oldSubId] : [];
        var count = arr.filter(Boolean).length;
        if (count > 0){
          if (!out.marks[dk]) out.marks[dk] = {};
          out.marks[dk][aid] = Math.min(20, count);
        }
      });
    });

    /* Convert legacy sessions -> actual time blocks (never fakes plannedMin) */
    (legacy.sessions || []).forEach(function(ses){
      var aid = subToAct[ses.subId];
      if (!aid) return;
      var dk = ses.date ? String(ses.date).slice(0, 10) : G.WorkOSTime.dateKey(ses.ts || Date.now());
      var mins = Math.max(0, Number(ses.min || ses.minutes || 0));
      out.blocks.push({
        id: S.uid('blk'),
        activityId: aid,
        date: dk,
        title: String(ses.note || 'جلسة مستوردة').slice(0, 100),
        startTime: '',
        plannedMin: mins,
        actualSec: mins * 60,
        pausedSec: 0,
        status: 'done',
        output: 'مستوردة من Learn OS v24',
        notes: '',
        createdAt: Number(ses.ts) || Date.now(),
        updatedAt: Date.now()
      });
    });

    /* Convert legacy SM-2 flashcards silently for study activities */
    (legacy.flashcards || []).forEach(function(fc){
      var aid = subToAct[fc.subId];
      if (!aid) return;
      out.flashcards.push({
        id: S.uid('fc'),
        activityId: aid,
        front: String(fc.q || fc.front || ''),
        back: String(fc.a || fc.back || ''),
        reps: Number(fc.reps) || 0,
        interval: Number(fc.ivl || fc.interval) || 1,
        ease: Number(fc.ef || fc.ease) || 2.5,
        due: Number(fc.due) || Date.now()
      });
    });

    /* Silently archive old gamification data without exposing it */
    out.legacyArchive = {
      source: 'learn-os-v24',
      importedAt: new Date().toISOString(),
      legacyRewardsCount: legacy.rewards ? Object.keys(legacy.rewards.badges || {}).length : 0
    };

    return S.normalizeState(out);
  }

  G.WorkOSMigrate = {
    isLegacyV24: isLegacyV24,
    convertV24: convertV24
  };
})(typeof window !== 'undefined' ? window : globalThis);
