/* WorkOS UI — Today View: Hybrid Time Blocks & Weekly Marker Highlighter Ledger */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var T = G.WorkOSTime;
  var E = G.WorkOSEngine;

  function renderToday(root){
    var state = E.getState();
    var ui = E.getUI();
    var acts = E.activeActivities();
    var dayBlocks = E.blocksForDate(ui.selectedDate);
    var sum = T.summarizeBlocks(dayBlocks);
    var goal = state.settings.dailyGoalMin || 180;
    var actualMinLive = Math.round(dayBlocks.reduce(function(acc, b){ return acc + E.liveBlockElapsedSec(b); }, 0) / 60);
    var remainMin = Math.max(0, goal - actualMinLive);
    var isToday = ui.selectedDate === T.dateKey(new Date());

    var actRows = acts.map(function(a){
      var on = ui.filterActivityId === a.id ? 'on' : '';
      var cnt = (state.marks[ui.selectedDate] && state.marks[ui.selectedDate][a.id]) || 0;
      return '<button class="act-item ' + on + '" data-filter-act="' + S.esc(a.id) + '">' +
        '<span style="font-size:13px;line-height:1">' + S.typeIcon(a.type) + '</span>' +
        '<span class="nm">' + S.esc(a.name) + '</span>' +
        '<span class="meta num">' + (cnt ? cnt + '✦' : S.typeLabel(a.type)) + '</span>' +
      '</button>';
    }).join('');

    var sidebarHTML =
      '<aside class="side-col">' +
        '<div class="paper today-card">' +
          '<div class="today-card-top">' +
            '<div>' +
              '<div class="today-date">' + T.formatDateAR(ui.selectedDate) + '</div>' +
              '<div class="today-sub">' + (isToday ? 'اليوم الحالي' : 'مراجعة يوم سابق') + ' · الهدف ' + T.formatMin(goal) + '</div>' +
            '</div>' +
            '<span class="chip ' + (sum.completionRate >= 80 && sum.total ? 'ok' : '') + ' num">' + sum.completionRate + '%</span>' +
          '</div>' +
          '<div class="bar"><span style="width:' + Math.min(100, Math.round((actualMinLive / goal) * 100)) + '%;background:var(--accent)"></span></div>' +
          '<div class="today-kpis">' +
            '<div class="tkpi"><b class="num">' + T.formatMin(actualMinLive) + '</b><i>فعلي</i></div>' +
            '<div class="tkpi"><b class="num">' + T.formatMin(sum.plannedMin) + '</b><i>مخطط</i></div>' +
            '<div class="tkpi"><b class="num">' + T.formatMin(remainMin) + '</b><i>متبقٍ</i></div>' +
          '</div>' +
        '</div>' +
        '<div class="paper side-acts">' +
          '<div class="side-hd">' +
            '<h2>الأنشطة</h2>' +
            '<button class="btn xs pri" data-open-new-act="1">' + S.icon('plus') + ' جديد</button>' +
          '</div>' +
          '<div class="side-list">' +
            '<button class="act-item ' + (!ui.filterActivityId ? 'on' : '') + '" data-filter-act="">' +
              '<span class="dot" style="background:var(--ink)"></span>' +
              '<span class="nm">كل الأنشطة</span>' +
              '<span class="meta num">' + acts.length + '</span>' +
            '</button>' +
            (actRows || '<div style="padding:14px 8px;text-align:center;font-size:11px;color:var(--ink3)">لا أنشطة بعد — أضف أول نشاط لتبدأ.</div>') +
          '</div>' +
        '</div>' +
      '</aside>';

    var QUOTES = [
      'خطوة هادئة متقنة أفضل من عشر خطوات متعجّلة.',
      'اجعل يومك بسيطاً: عمل مهم واحد، ثم ما يليه.',
      'التركيز فنٌّ يُمارَس كل صباح على ورقة بيضاء.',
      'التقدّم الصغير المستمر يصنع الفارق الأكبر.',
      'رتّب وقتك برفق، ودع الإنجاز يتحدّث عن نفسه.'
    ];
    var qIdx = (T.parseDateKey(ui.selectedDate).getDate()) % QUOTES.length;
    var quoteStrip = state.settings.showQuote !== false
      ? '<div class="notebook-note no-print"><span class="qt">✦ ' + QUOTES[qIdx] + '</span></div>'
      : '';
    var bodyHTML = quoteStrip + (ui.todayMode === 'week'
      ? renderWeekLedger(state, ui, acts)
      : renderBlocksLedger(state, ui, acts, dayBlocks));

    root.innerHTML =
      '<div class="today-grid">' +
        sidebarHTML +
        '<section class="paper main-ledger">' +
          '<div class="ledger-hd">' +
            '<h1>' + (ui.todayMode === 'week' ? 'جدول التتبع الأسبوعي' : 'مربعات العمل اليومية') + '</h1>' +
            '<div class="seg no-print">' +
              '<button data-today-mode="blocks" class="' + (ui.todayMode === 'blocks' ? 'on' : '') + '">مربعات الوقت</button>' +
              '<button data-today-mode="week" class="' + (ui.todayMode === 'week' ? 'on' : '') + '">جدول الأسبوع</button>' +
            '</div>' +
            '<div class="day-nav no-print" style="margin-inline-start:auto">' +
              '<button class="btn icon sm gh" data-day-step="' + (ui.todayMode === 'week' ? -7 : -1) + '" title="السابق">' + S.icon('right') + '</button>' +
              '<span class="lbl num">' + (ui.todayMode === 'week' ? 'أسبوع ' + T.formatShortDate(T.weekStartKey(ui.selectedDate)) : T.formatShortDate(ui.selectedDate)) + '</span>' +
              '<button class="btn icon sm gh" data-day-step="' + (ui.todayMode === 'week' ? 7 : 1) + '" title="التالي">' + S.icon('left') + '</button>' +
              (!isToday ? '<button class="btn xs gh" data-day-today="1">اليوم</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="ledger-body">' + bodyHTML + '</div>' +
        '</section>' +
      '</div>';
  }

  function renderBlocksLedger(state, ui, acts, blocks){
    if (!acts.length){
      return '<div class="empty">' +
        '<h3>مساحة عملك فارغة وجاهزة</h3>' +
        '<p>أضف أول نشاط (عمل، مشروع، دراسة، صحة…) لتبدأ بتقسيم وقتك إلى مربعات واضحة.</p>' +
        '<button class="btn pri" data-open-new-act="1">' + S.icon('plus') + ' إضافة أول نشاط</button>' +
      '</div>';
    }

    var opts = acts.map(function(a){
      return '<option value="' + S.esc(a.id) + '" ' + (ui.filterActivityId === a.id ? 'selected' : '') + '>' + S.esc(a.name) + '</option>';
    }).join('');

    var quickAdd =
      '<form class="quick-add no-print" id="quickBlockForm">' +
        '<select class="sel sm" name="activityId" required>' + opts + '</select>' +
        '<input class="inp sm title-in" name="title" placeholder="ما العمل الذي ستنجزه في هذا المربع؟" autocomplete="off">' +
        '<input class="inp sm time-in" name="startTime" type="time" title="وقت البداية (اختياري)">' +
        '<input class="inp sm min-in num" name="plannedMin" type="number" min="5" max="480" value="45" title="المدة المخططة بالدقائق">' +
        '<button class="btn sm pri" type="submit">' + S.icon('plus') + ' إضافة</button>' +
      '</form>';

    if (!blocks.length){
      return quickAdd + '<div class="empty" style="padding:26px 16px"><p style="margin:0">لا توجد مربعات عمل في هذا اليوم بعد. استخدم الشريط أعلاه لإضافة مربع خلال ثوانٍ.</p></div>';
    }

    var rows = blocks.map(function(b){
      var a = E.findActivity(b.activityId) || { name: '—', color: '#64748B' };
      var st = S.BLOCK_STATUS[b.status] || S.BLOCK_STATUS.planned;
      var isRun = ui.timer.blockId === b.id && ui.timer.status === 'running';
      var actSec = E.liveBlockElapsedSec(b);
      var pauSec = E.liveBlockPausedSec(b);
      return '<tr class="' + (b.status === 'done' ? 'is-done' : '') + (isRun ? ' is-running' : '') + '">' +
        '<td>' +
          '<div class="blk-cell">' +
            '<span class="blk-marker" style="background:' + a.color + '"></span>' +
            '<div>' +
              '<div class="blk-title" data-open-block="' + S.esc(b.id) + '">' + S.esc(b.title) + '</div>' +
              '<div class="blk-sub">' + S.esc(a.name) + (b.startTime ? ' · <span class="mono">' + S.esc(b.startTime) + '</span>' : '') + (b.output ? ' · ' + S.esc(b.output) : '') + '</div>' +
            '</div>' +
          '</div>' +
        '</td>' +
        '<td class="num">' +
          '<span class="dur-ctrl">' +
            '<button class="no-print" data-blk-delta="-5" data-blk-id="' + S.esc(b.id) + '">−</button>' +
            '<b>' + b.plannedMin + ' د</b>' +
            '<button class="no-print" data-blk-delta="5" data-blk-id="' + S.esc(b.id) + '">+</button>' +
          '</span>' +
        '</td>' +
        '<td class="mono">' + T.formatClockSec(actSec) + (pauSec >= 60 ? '<div class="blk-sub">توقف ' + Math.round(pauSec / 60) + ' د</div>' : '') + '</td>' +
        '<td><span class="chip ' + st.cls + '">' + st.label + '</span></td>' +
        '<td class="no-print">' +
          '<div class="row-acts">' +
            (b.status !== 'done'
              ? (isRun
                  ? '<button class="btn icon xs" data-blk-pause="' + S.esc(b.id) + '" title="إيقاف مؤقت">' + S.icon('pause') + '</button>'
                  : '<button class="btn icon xs acc" data-blk-start="' + S.esc(b.id) + '" title="ابدأ العمل">' + S.icon('play') + '</button>') +
                '<button class="btn icon xs" data-blk-done="' + S.esc(b.id) + '" title="تسجيل إنجاز">' + S.icon('check') + '</button>'
              : '') +
            '<button class="btn icon xs gh" data-blk-del="' + S.esc(b.id) + '" title="حذف">' + S.icon('trash') + '</button>' +
          '</div>' +
        '</td>' +
      '</tr>';
    }).join('');

    var cards = blocks.map(function(b){
      var a = E.findActivity(b.activityId) || { name: '—', color: '#64748B' };
      var st = S.BLOCK_STATUS[b.status] || S.BLOCK_STATUS.planned;
      var isRun = ui.timer.blockId === b.id && ui.timer.status === 'running';
      return '<div class="bcard ' + (isRun ? 'is-running' : '') + '" style="--mc:' + a.color + '">' +
        '<div class="bcard-top">' +
          '<div>' +
            '<b style="font-size:13px;cursor:pointer" data-open-block="' + S.esc(b.id) + '">' + S.esc(b.title) + '</b>' +
            '<div class="blk-sub">' + S.esc(a.name) + (b.startTime ? ' · ' + b.startTime : '') + ' · مخطط ' + b.plannedMin + ' د</div>' +
          '</div>' +
          '<span class="chip ' + st.cls + '">' + st.label + '</span>' +
        '</div>' +
        '<div class="bcard-acts">' +
          '<span class="mono" style="font-size:12px;font-weight:700">' + T.formatClockSec(E.liveBlockElapsedSec(b)) + '</span>' +
          '<div style="margin-inline-start:auto;display:flex;gap:5px">' +
            (b.status !== 'done'
              ? (isRun
                  ? '<button class="btn sm" data-blk-pause="' + S.esc(b.id) + '">إيقاف</button>'
                  : '<button class="btn sm acc" data-blk-start="' + S.esc(b.id) + '">ابدأ</button>') +
                '<button class="btn sm" data-blk-done="' + S.esc(b.id) + '">إنجاز</button>'
              : '') +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    return quickAdd +
      '<div class="bt-wrap"><table class="bt">' +
        '<thead><tr><th>النشاط والمربع</th><th>المخطط</th><th>الفعلي</th><th>الحالة</th><th class="no-print">إجراء</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>' +
      '<div class="blk-cards">' + cards + '</div>';
  }

  function renderWeekLedger(state, ui, acts){
    if (!acts.length){
      return '<div class="empty"><h3>لا توجد أنشطة لعرضها</h3><p>أضف نشاطاً واحداً على الأقل لبدء التلوين بقلم الماركر.</p><button class="btn pri" data-open-new-act="1">' + S.icon('plus') + ' إضافة نشاط</button></div>';
    }
    var keys = T.weekKeys(ui.selectedDate);
    var todayKey = T.dateKey(new Date());
    var shown = ui.filterActivityId ? acts.filter(function(a){ return a.id === ui.filterActivityId; }) : acts;

    var head = '<tr><th class="act-col">النشاط</th>' +
      keys.map(function(k){
        var cls = k === todayKey ? 'today-col' : '';
        return '<th class="' + cls + '">' + T.dayName(k) + '<i>' + T.formatShortDate(k) + '</i></th>';
      }).join('') +
      '<th>المجموع</th></tr>';

    var body = shown.map(function(a){
      var total = 0;
      var target = a.dailyTargetBlocks || 3;
      var cells = keys.map(function(k){
        var cnt = (state.marks[k] && state.marks[k][a.id]) || 0;
        total += cnt;
        var sqCount = Math.max(target, cnt + (cnt >= target && cnt < 8 ? 1 : 0));
        var sqs = '';
        for (var i = 0; i < sqCount; i++){
          var on = i < cnt ? 'on' : '';
          var extra = i >= target ? 'extra' : '';
          sqs += '<button class="sq ' + on + ' ' + extra + '" style="--sqc:' + a.color + '" data-mk-d="' + k + '" data-mk-a="' + S.esc(a.id) + '" data-mk-i="' + i + '" title="اضغط للتلوين بقلم الماركر (زر أيمن لمسح اليوم)"></button>';
        }
        var d = T.parseDateKey(k).getDay();
        var cls = k === todayKey ? 'today-col' : (d === 5 || d === 6 ? 'wknd-col' : '');
        return '<td class="' + cls + '"><div class="sq-row">' + sqs + '</div></td>';
      }).join('');
      return '<tr>' +
        '<td class="act-col"><span class="dot" style="background:' + a.color + ';margin-inline-end:6px"></span>' + S.esc(a.name) + '</td>' +
        cells +
        '<td class="num" style="font-weight:800">' + total + '</td>' +
      '</tr>';
    }).join('');

    return '<div class="wgrid-wrap"><table class="wgrid"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p style="margin-top:8px;font-size:11px;color:var(--ink3)">اضغط أي مربع لتلوينه بقلم الماركر بلون النشاط · المربع المتقطّع يمثّل وحدة إضافية فوق الهدف اليومي · الزر الأيمن يمسح خانات اليوم.</p>';
  }

  G.WorkOSUI_Today = { renderToday: renderToday };
})(window);
