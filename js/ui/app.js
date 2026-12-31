/* WorkOS UI — App Shell, View Router, Event Delegation, Command Palette & PWA Boot */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var T = G.WorkOSTime;
  var E = G.WorkOSEngine;

  function $(sel, r){ return (r || document).querySelector(sel); }
  function $$(sel, r){ return Array.prototype.slice.call((r || document).querySelectorAll(sel)); }

  function toast(msg, kind, undoBtn){
    var wrap = $('#toasts');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<span>' + S.esc(msg) + '</span>' + (undoBtn ? '<button data-undo="1">تراجع</button>' : '');
    wrap.appendChild(el);
    var ub = el.querySelector('[data-undo]');
    if (ub) ub.onclick = function(){ if (E.undo()) toast('تم التراجع', 'ok'); el.remove(); };
    setTimeout(function(){ el.remove(); }, undoBtn ? 5000 : 2800);
  }

  function applyAppearance(){
    var st = E.getState().settings || {};
    document.body.setAttribute('data-theme', st.theme || 'ink');
    document.body.setAttribute('data-paper', st.paper || 'dots');
  }
  function openThemeModal(){
    var layer = $('#modalLayer');
    layer.innerHTML =
      '<div class="scrim" data-close-modal="1"></div>' +
      '<div class="modal">' +
        '<div class="dh"><h3>تخصيص الدفتر والألوان</h3><button class="btn icon sm gh" data-close-modal="1">' + S.icon('close') + '</button></div>' +
        '<div class="db">' + G.WorkOSUI_Settings.renderThemePickerHTML(E.getState()) + '</div>' +
        '<div class="df"><button class="btn pri" data-close-modal="1">تم</button></div>' +
      '</div>';
    layer.classList.add('on');
  }
  function renderNavIcons(){
    $('#brandMark').innerHTML = S.icon('logo');
    $('#cmdBtn').innerHTML = S.icon('search');
    if ($('#themeBtn')) $('#themeBtn').innerHTML = S.icon('palette');
    var labels = { today: ['today', 'اليوم'], activities: ['list', 'الأنشطة'], analytics: ['chart', 'المراجعة'], settings: ['settings', 'البيانات'] };
    $$('#bottomNav button').forEach(function(b){
      var v = b.dataset.view;
      b.innerHTML = S.icon(labels[v][0]) + '<span>' + labels[v][1] + '</span>';
    });
  }

  function renderActivePill(){
    var pill = $('#activeTimerPill');
    var ui = E.getUI();
    if (!ui.timer.blockId || ui.timer.status === 'idle'){ pill.hidden = true; return; }
    var b = E.findBlock(ui.timer.blockId);
    if (!b){ pill.hidden = true; return; }
    pill.hidden = false;
    pill.innerHTML = '<span class="dot-live"></span><span class="mono">' + T.formatClockSec(E.liveBlockElapsedSec(b)) + '</span> ' + S.esc(b.title);
  }

  function renderAll(){
    applyAppearance();
    var ui = E.getUI();
    ['today', 'activities', 'analytics', 'settings'].forEach(function(v){
      var sec = $('#view-' + v);
      if (sec) sec.hidden = ui.view !== v;
    });
    $$('#topNav button, #bottomNav button').forEach(function(b){
      b.classList.toggle('on', b.dataset.view === ui.view);
    });

    if (ui.view === 'today') G.WorkOSUI_Today.renderToday($('#view-today'));
    else if (ui.view === 'activities') G.WorkOSUI_Activities.renderActivities($('#view-activities'));
    else if (ui.view === 'analytics') G.WorkOSUI_Analytics.renderAnalytics($('#view-analytics'));
    else if (ui.view === 'settings') G.WorkOSUI_Settings.renderSettings($('#view-settings'));

    renderDrawer();
    renderActivePill();
  }

  function renderDrawer(){
    var layer = $('#drawerLayer');
    var d = E.getUI().drawer;
    if (!d){ layer.classList.remove('on'); layer.innerHTML = ''; return; }
    if (d.kind === 'block'){
      var b = E.findBlock(d.id);
      if (!b){ layer.classList.remove('on'); return; }
      layer.innerHTML = G.WorkOSUI_Activities.renderBlockDrawer(b);
      layer.classList.add('on');
    } else if (d.kind === 'activity'){
      var a = E.findActivity(d.id);
      if (!a){ layer.classList.remove('on'); return; }
      layer.innerHTML = G.WorkOSUI_Activities.renderActivityDrawer(a);
      layer.classList.add('on');
    }
  }

  function openNewActivityModal(){
    var layer = $('#modalLayer');
    var defColor = S.PALETTE[E.getState().activities.length % S.PALETTE.length];
    var typeOpts = S.ACTIVITY_TYPES.map(function(t){ return '<option value="' + t.id + '">' + t.label + '</option>'; }).join('');
    var sws = S.PALETTE.map(function(c){
      return '<button type="button" class="sw ' + (c === defColor ? 'on' : '') + '" style="background:' + c + '" data-pick-color="' + c + '"></button>';
    }).join('');
    layer.innerHTML =
      '<div class="scrim" data-close-modal="1"></div>' +
      '<div class="modal">' +
        '<div class="dh"><h3>إضافة نشاط جديد</h3><button class="btn icon sm gh" data-close-modal="1">' + S.icon('close') + '</button></div>' +
        '<form id="newActForm">' +
          '<div class="db">' +
            '<div class="fg"><label>اسم النشاط أو المشروع</label><input class="inp" id="naName" name="name" placeholder="مثال: كتابة التقرير، مشروع المتجر، اللغة الإنجليزية…" required autocomplete="off"></div>' +
            '<div class="frow">' +
              '<div class="fg"><label>نوع النشاط</label><select class="sel" name="type">' + typeOpts + '</select></div>' +
              '<div class="fg"><label>هدف أسبوعي (دقيقة · اختياري)</label><input class="inp num" name="weeklyTargetMin" type="number" min="0" max="10080" value="0"></div>' +
            '</div>' +
            '<div class="fg"><label>لون التمييز وقلم الماركر</label><div class="swatches" style="margin-bottom:6px">' + sws + '</div><div class="cp-wrap"><input type="color" id="naColor" name="color" value="' + defColor + '"><input class="inp" id="naColorHex" value="' + defColor + '"></div></div>' +
          '</div>' +
          '<div class="df"><button type="button" class="btn gh" data-close-modal="1">إلغاء</button><button type="submit" class="btn pri">حفظ النشاط</button></div>' +
        '</form>' +
      '</div>';
    layer.classList.add('on');
    setTimeout(function(){ var i = $('#naName'); if (i) i.focus(); }, 30);
  }

  function closeModal(){ var l = $('#modalLayer'); l.classList.remove('on'); l.innerHTML = ''; }

  function openCmd(){
    $('#cmdLayer').classList.add('on');
    var q = $('#cmdQ'); q.value = ''; renderCmd(''); setTimeout(function(){ q.focus(); }, 20);
  }
  function closeCmd(){ $('#cmdLayer').classList.remove('on'); }
  function renderCmd(q){
    q = String(q || '').trim().toLowerCase();
    var items = [
      { label: 'إضافة نشاط جديد', hint: 'إجراء', run: openNewActivityModal },
      { label: 'الانتقال إلى: اليوم', hint: 'صفحة', run: function(){ E.getUI().view = 'today'; E.persistUI(); renderAll(); } },
      { label: 'الانتقال إلى: الأنشطة والمشاريع', hint: 'صفحة', run: function(){ E.getUI().view = 'activities'; E.persistUI(); renderAll(); } },
      { label: 'الانتقال إلى: المراجعة والتحليلات', hint: 'صفحة', run: function(){ E.getUI().view = 'analytics'; E.persistUI(); renderAll(); } },
      { label: 'الانتقال إلى: الإعدادات والبيانات', hint: 'صفحة', run: function(){ E.getUI().view = 'settings'; E.persistUI(); renderAll(); } },
      { label: 'تصدير نسخة احتياطية JSON', hint: 'بيانات', run: function(){ G.WorkOSDB.exportJSON(E.getState()); toast('تم تصدير النسخة الاحتياطية', 'ok'); } }
    ];
    E.activeActivities().forEach(function(a){
      items.push({ label: a.name, hint: S.typeLabel(a.type), run: function(){ E.getUI().view = 'today'; E.getUI().filterActivityId = a.id; renderAll(); } });
    });
    var filtered = items.filter(function(it){ return !q || it.label.toLowerCase().indexOf(q) >= 0; });
    window._cmdItems = filtered;
    $('#cmdList').innerHTML = filtered.map(function(it, idx){
      return '<button class="cmd-it" data-cmd-idx="' + idx + '"><span>' + S.esc(it.label) + '</span><i>' + S.esc(it.hint) + '</i></button>';
    }).join('') || '<div style="padding:16px;text-align:center;color:var(--ink3)">لا توجد نتائج</div>';
  }

  function wireEvents(){
    document.addEventListener('click', function(e){
      var t = e.target.closest('button,[data-close-modal],[data-close-drawer],[data-cmd-close],[data-open-block]');
      if (!t) return;

      if (t.dataset.view){
        E.getUI().view = t.dataset.view;
        E.persistUI();
        renderAll();
        return;
      }
      if (t.id === 'activeTimerPill'){
        E.getUI().view = 'today';
        E.getUI().todayMode = 'blocks';
        renderAll();
        return;
      }
      if (t.id === 'cmdBtn'){ openCmd(); return; }
      if (t.id === 'themeBtn'){ openThemeModal(); return; }
      if (t.dataset.setTheme){
        E.getState().settings.theme = t.dataset.setTheme;
        E.scheduleSave(); applyAppearance();
        if ($('#modalLayer').classList.contains('on')) openThemeModal();
        else renderAll();
        return;
      }
      if (t.dataset.setPaper){
        E.getState().settings.paper = t.dataset.setPaper;
        E.scheduleSave(); applyAppearance();
        if ($('#modalLayer').classList.contains('on')) openThemeModal();
        else renderAll();
        return;
      }
      if (t.dataset.cmdClose){ closeCmd(); return; }
      if (t.dataset.cmdIdx != null){
        var it = (window._cmdItems || [])[Number(t.dataset.cmdIdx)];
        closeCmd();
        if (it && it.run) it.run();
        return;
      }
      if (t.dataset.todayMode){
        E.getUI().todayMode = t.dataset.todayMode;
        E.persistUI();
        renderAll();
        return;
      }
      if (t.dataset.dayStep){
        E.getUI().selectedDate = T.addDays(E.getUI().selectedDate, Number(t.dataset.dayStep));
        renderAll();
        return;
      }
      if (t.dataset.dayToday){
        E.getUI().selectedDate = T.dateKey(new Date());
        renderAll();
        return;
      }
      if (t.dataset.filterAct !== undefined){
        E.getUI().filterActivityId = t.dataset.filterAct;
        renderAll();
        return;
      }
      if (t.dataset.openNewAct){ openNewActivityModal(); return; }
      if (t.dataset.closeModal){ closeModal(); return; }
      if (t.dataset.closeDrawer){ E.getUI().drawer = null; renderDrawer(); return; }
      if (t.dataset.pickColor){
        var c = t.dataset.pickColor;
        $$('.sw').forEach(function(sw){ sw.classList.toggle('on', sw.dataset.pickColor === c); });
        if ($('#naColor')) $('#naColor').value = c;
        if ($('#naColorHex')) $('#naColorHex').value = c;
        return;
      }
      if (t.dataset.openBlock){ E.getUI().drawer = { kind: 'block', id: t.dataset.openBlock }; renderDrawer(); return; }
      if (t.dataset.openAct){ E.getUI().drawer = { kind: 'activity', id: t.dataset.openAct }; renderDrawer(); return; }
      if (t.dataset.addBlkFor){
        E.getUI().view = 'today';
        E.getUI().todayMode = 'blocks';
        E.getUI().filterActivityId = t.dataset.addBlkFor;
        E.createBlock({ activityId: t.dataset.addBlkFor, title: 'مربع عمل جديد', plannedMin: 45 });
        toast('أُضيف مربع عمل لليوم', 'ok');
        return;
      }
      if (t.dataset.blkDelta){ E.adjustBlockMin(t.dataset.blkId, Number(t.dataset.blkDelta), 'planned'); return; }
      if (t.dataset.blkStart){ E.startBlock(t.dataset.blkStart); return; }
      if (t.dataset.blkPause){ E.pauseBlock(t.dataset.blkPause); return; }
      if (t.dataset.blkDone){ E.completeBlock(t.dataset.blkDone); toast('تم تسجيل الإنجاز ✓', 'ok', true); return; }
      if (t.dataset.blkDel){ E.deleteBlock(t.dataset.blkDel); toast('تم حذف مربع العمل', '', true); return; }
      if (t.dataset.actDel){ E.deleteActivity(t.dataset.actDel); toast('تم حذف النشاط', '', true); return; }
      if (t.dataset.mkD){ E.toggleMark(t.dataset.mkD, t.dataset.mkA, Number(t.dataset.mkI)); return; }
      if (t.dataset.anaRange){ E.getUI().analyticsRange = Number(t.dataset.anaRange); renderAll(); return; }

      if (t.id === 'saveBlockDrawer'){
        E.updateBlock(t.dataset.id, {
          title: $('#dbTitle').value.trim() || 'مربع عمل',
          status: $('#dbStatus').value,
          startTime: $('#dbStart').value,
          plannedMin: S.clamp($('#dbPlanned').value, 0, 720),
          actualSec: S.clamp($('#dbActual').value, 0, 1440) * 60,
          output: $('#dbOutput').value.trim(),
          notes: $('#dbNotes').value
        });
        E.getUI().drawer = null;
        toast('تم حفظ المربع', 'ok');
        return;
      }
      if (t.id === 'saveActDrawer'){
        E.updateActivity(t.dataset.id, {
          name: $('#daName').value.trim() || 'نشاط',
          type: $('#daType').value,
          color: S.hexOk($('#daColor').value),
          weeklyTargetMin: S.clamp($('#daWk').value, 0, 10080),
          dailyTargetBlocks: S.clamp($('#daDaily').value, 1, 12),
          notes: $('#daNotes').value
        });
        E.getUI().drawer = null;
        toast('تم حفظ النشاط', 'ok');
        return;
      }
      if (t.id === 'addSubBtn'){
        var inp = $('#newSubIn');
        var val = inp.value.trim();
        if (!val) return;
        var a = E.findActivity(t.dataset.actId);
        if (!a) return;
        a.subtasks.push({ id: S.uid('st'), title: val, done: false });
        E.scheduleSave(); E.emit();
        return;
      }
      if (t.dataset.subDel){
        var act = E.findActivity(t.dataset.actId);
        if (!act) return;
        act.subtasks = act.subtasks.filter(function(st){ return st.id !== t.dataset.subDel; });
        E.scheduleSave(); E.emit();
        return;
      }
      if (t.id === 'btnExpJSON'){
        E.getState().settings.lastBackupAt = Date.now();
        G.WorkOSDB.exportJSON(E.getState());
        toast('تم تصدير النسخة الاحتياطية JSON', 'ok');
        return;
      }
      if (t.id === 'btnExpCSV'){ G.WorkOSDB.exportBlocksCSV(E.getState()); toast('تم تصدير جدول CSV', 'ok'); return; }
      if (t.id === 'btnImpJSON'){ $('#importInput').click(); return; }
      if (t.id === 'btnResetAll'){
        if (confirm('هل أنت متأكد من مسح جميع البيانات المحلية والبدء من الصفر؟')){
          E.replaceState(S.blankState());
          toast('بدأت مساحة عمل جديدة ونظيفة', 'ok');
        }
        return;
      }
    });

    /* Right-click clears marker day cells */
    document.addEventListener('contextmenu', function(e){
      var sq = e.target.closest('.sq');
      if (!sq) return;
      e.preventDefault();
      E.clearMark(sq.dataset.mkD, sq.dataset.mkA);
      toast('تم مسح خانات اليوم', '');
    });

    document.addEventListener('submit', function(e){
      if (e.target.id === 'quickBlockForm'){
        e.preventDefault();
        var f = new FormData(e.target);
        E.createBlock({
          activityId: f.get('activityId'),
          title: f.get('title') || 'مربع عمل',
          startTime: f.get('startTime') || '',
          plannedMin: Number(f.get('plannedMin')) || 45
        });
        toast('أُضيف مربع العمل', 'ok');
      }
      if (e.target.id === 'newActForm'){
        e.preventDefault();
        var f2 = new FormData(e.target);
        E.createActivity({
          name: f2.get('name'),
          type: f2.get('type'),
          weeklyTargetMin: Number(f2.get('weeklyTargetMin')) || 0,
          color: $('#naColor').value
        });
        closeModal();
        toast('تم إنشاء النشاط', 'ok');
      }
    });

    document.addEventListener('change', function(e){
      if (e.target.dataset.subToggle){
        var act = E.findActivity(e.target.dataset.actId);
        if (!act) return;
        var st = act.subtasks.find(function(x){ return x.id === e.target.dataset.subToggle; });
        if (st){ st.done = e.target.checked; E.scheduleSave(); E.emit(); }
      }
      if (e.target.id === 'setShowQuote'){
        E.getState().settings.showQuote = e.target.checked;
        E.scheduleSave(); E.emit();
        return;
      }
      if (e.target.id === 'setDailyGoal'){
        E.getState().settings.dailyGoalMin = S.clamp(e.target.value, 15, 960);
        E.scheduleSave();
        toast('تم تحديث الهدف اليومي', 'ok');
      }
      if (e.target.id === 'importInput'){
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(){
          try {
            var parsed = JSON.parse(String(reader.result));
            var payload = parsed && parsed.app === 'WorkOS' && parsed.data ? parsed.data : parsed;
            if (G.WorkOSMigrate.isLegacyV24(payload)){
              var converted = G.WorkOSMigrate.convertV24(payload);
              E.replaceState(converted);
              toast('تم ترحيل نسخة Learn OS v24 بنجاح (' + converted.activities.length + ' نشاط)', 'ok');
            } else {
              E.replaceState(payload);
              toast('تم استيراد النسخة الاحتياطية بنجاح', 'ok');
            }
          } catch (err) {
            toast('تعذّر قراءة الملف — تأكد أنه JSON صالح', 'err');
          }
          e.target.value = '';
        };
        reader.readAsText(file);
      }
    });

    document.addEventListener('input', function(e){
      if (e.target.id === 'cmdQ') renderCmd(e.target.value);
      if (e.target.id === 'naColor' && $('#naColorHex')) $('#naColorHex').value = e.target.value;
      if (e.target.id === 'naColorHex' && /^#[0-9a-fA-F]{6}$/.test(e.target.value)) $('#naColor').value = e.target.value;
      if (e.target.id === 'daColor' && $('#daColorHex')) $('#daColorHex').value = e.target.value;
      if (e.target.id === 'daColorHex' && /^#[0-9a-fA-F]{6}$/.test(e.target.value)) $('#daColor').value = e.target.value;
    });

    document.addEventListener('keydown', function(e){
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); openCmd(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)){
        if (E.undo()){ e.preventDefault(); toast('تم التراجع', 'ok'); }
      }
      if (e.key === 'Escape'){ closeCmd(); closeModal(); if (E.getUI().drawer){ E.getUI().drawer = null; renderDrawer(); } }
    });
  }

  /* Live 1-second timer UI ticker */
  setInterval(function(){
    var ui = E.getUI();
    if (ui.timer.blockId && ui.timer.status === 'running'){
      renderActivePill();
      if (ui.view === 'today' && ui.todayMode === 'blocks'){
        G.WorkOSUI_Today.renderToday($('#view-today'));
      }
    }
  }, 1000);

  /* Service Worker registration for PWA */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')){
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('./sw.js').catch(function(){});
    });
  }

  /* Boot */
  renderNavIcons();
  wireEvents();
  E.subscribe(renderAll);
  E.init();
})(window);
