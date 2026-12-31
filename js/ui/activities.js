/* WorkOS UI — Activities & Projects + Slide-over Detail Drawer (with optional SM-2 for study) */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var T = G.WorkOSTime;
  var E = G.WorkOSEngine;

  function renderActivities(root){
    var state = E.getState();
    var acts = state.activities.slice().sort(function(a, b){ return (a.archived ? 1 : 0) - (b.archived ? 1 : 0); });
    var wkStart = T.weekStartKey(T.dateKey(new Date()));
    var wkSet = {};
    T.weekKeys(wkStart).forEach(function(k){ wkSet[k] = true; });

    var cards = acts.map(function(a){
      var wkBlocks = state.blocks.filter(function(b){ return b.activityId === a.id && wkSet[b.date]; });
      var sum = T.summarizeBlocks(wkBlocks);
      var subDone = a.subtasks.filter(function(st){ return st.done; }).length;
      return '<div class="acard" style="--ac:' + a.color + (a.archived ? ';opacity:.6' : '') + '">' +
        '<div class="acard-hd">' +
          '<span class="dot" style="background:' + a.color + '"></span>' +
          '<h3>' + S.esc(a.name) + '</h3>' +
          '<span class="chip">' + S.typeLabel(a.type) + '</span>' +
        '</div>' +
        '<div class="acard-stats num">' +
          '<span>هذا الأسبوع: <b>' + T.formatMin(sum.actualMin) + '</b></span>' +
          '<span>مخطط: <b>' + T.formatMin(sum.plannedMin) + '</b></span>' +
          '<span>خطوات: <b>' + subDone + '/' + a.subtasks.length + '</b></span>' +
        '</div>' +
        (a.weeklyTargetMin > 0
          ? '<div class="bar"><span style="width:' + Math.min(100, Math.round((sum.actualMin / a.weeklyTargetMin) * 100)) + '%;background:' + a.color + '"></span></div>'
          : '') +
        '<div style="display:flex;gap:6px;margin-top:4px">' +
          '<button class="btn sm gh" data-open-act="' + S.esc(a.id) + '" style="flex:1">تفاصيل ومهام</button>' +
          '<button class="btn sm" data-add-blk-for="' + S.esc(a.id) + '">+ مربع اليوم</button>' +
        '</div>' +
      '</div>';
    }).join('');

    root.innerHTML =
      '<div class="page-hd">' +
        '<div><h1>الأنشطة والمشاريع</h1><p>نظّم عملك ومشاريعك ودراستك بحرية تامة دون قوالب جامدة.</p></div>' +
        '<div class="acts"><button class="btn pri" data-open-new-act="1">' + S.icon('plus') + ' نشاط جديد</button></div>' +
      '</div>' +
      (acts.length
        ? '<div class="act-grid">' + cards + '</div>'
        : '<div class="empty"><h3>لا توجد أنشطة بعد</h3><p>ابدأ بإنشاء أول نشاط أو مشروع شخصي.</p><button class="btn pri" data-open-new-act="1">' + S.icon('plus') + ' إضافة نشاط</button></div>');
  }

  function renderBlockDrawer(b){
    var a = E.findActivity(b.activityId) || { name: '—', color: '#2563EB' };
    var stOpts = Object.keys(S.BLOCK_STATUS).map(function(k){
      return '<option value="' + k + '" ' + (b.status === k ? 'selected' : '') + '>' + S.BLOCK_STATUS[k].label + '</option>';
    }).join('');
    return '<div class="scrim" data-close-drawer="1"></div>' +
      '<div class="drawer">' +
        '<div class="dh"><span class="dot" style="background:' + a.color + '"></span><h3>تعديل مربع العمل</h3><button class="btn icon sm gh" data-close-drawer="1">' + S.icon('close') + '</button></div>' +
        '<div class="db">' +
          '<div class="fg"><label>عنوان العمل</label><input class="inp" id="dbTitle" value="' + S.esc(b.title) + '"></div>' +
          '<div class="frow">' +
            '<div class="fg"><label>الحالة</label><select class="sel" id="dbStatus">' + stOpts + '</select></div>' +
            '<div class="fg"><label>وقت البداية (اختياري)</label><input class="inp" id="dbStart" type="time" value="' + S.esc(b.startTime) + '"></div>' +
          '</div>' +
          '<div class="frow">' +
            '<div class="fg"><label>المدة المخططة (دقيقة)</label><input class="inp num" id="dbPlanned" type="number" min="0" max="720" value="' + b.plannedMin + '"></div>' +
            '<div class="fg"><label>الوقت الفعلي (دقيقة)</label><input class="inp num" id="dbActual" type="number" min="0" max="1440" value="' + Math.round((b.actualSec || 0) / 60) + '"></div>' +
          '</div>' +
          '<div class="fg"><label>ماذا أنجزت؟ (مخرج الجلسة)</label><input class="inp" id="dbOutput" value="' + S.esc(b.output) + '" placeholder="ملخص من سطر واحد اختيارياً…"></div>' +
          '<div class="fg"><label>ملاحظات (اختياري)</label><textarea class="inp" id="dbNotes">' + S.esc(b.notes) + '</textarea></div>' +
        '</div>' +
        '<div class="df">' +
          '<button class="btn dg" data-blk-del="' + S.esc(b.id) + '" style="margin-inline-end:auto">حذف</button>' +
          '<button class="btn gh" data-close-drawer="1">إلغاء</button>' +
          '<button class="btn pri" id="saveBlockDrawer" data-id="' + S.esc(b.id) + '">حفظ التعديلات</button>' +
        '</div>' +
      '</div>';
  }

  function renderActivityDrawer(a){
    var typeOpts = S.ACTIVITY_TYPES.map(function(t){
      return '<option value="' + t.id + '" ' + (a.type === t.id ? 'selected' : '') + '>' + t.label + '</option>';
    }).join('');
    var subs = a.subtasks.map(function(st){
      return '<div class="sub-item ' + (st.done ? 'done' : '') + '">' +
        '<input type="checkbox" data-sub-toggle="' + S.esc(st.id) + '" data-act-id="' + S.esc(a.id) + '" ' + (st.done ? 'checked' : '') + '>' +
        '<span>' + S.esc(st.title) + '</span>' +
        '<button class="btn icon xs gh" data-sub-del="' + S.esc(st.id) + '" data-act-id="' + S.esc(a.id) + '">' + S.icon('trash') + '</button>' +
      '</div>';
    }).join('');

    var studySection = a.type === 'study'
      ? '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><b style="font-size:12px">ملاحظة المراجعة (SM-2 اختياري)</b><span class="chip acc">متاح لأنشطة الدراسة</span></div>' +
          '<p style="font-size:11px;color:var(--ink3)">بطاقات المراجعة المرتبطة بهذا النشاط: ' + E.getState().flashcards.filter(function(f){ return f.activityId === a.id; }).length + ' بطاقة.</p>' +
        '</div>'
      : '';

    return '<div class="scrim" data-close-drawer="1"></div>' +
      '<div class="drawer">' +
        '<div class="dh"><span class="dot" style="background:' + a.color + '"></span><h3>' + S.esc(a.name) + '</h3><button class="btn icon sm gh" data-close-drawer="1">' + S.icon('close') + '</button></div>' +
        '<div class="db">' +
          '<div class="fg"><label>اسم النشاط</label><input class="inp" id="daName" value="' + S.esc(a.name) + '"></div>' +
          '<div class="frow">' +
            '<div class="fg"><label>النوع</label><select class="sel" id="daType">' + typeOpts + '</select></div>' +
            '<div class="fg"><label>اللون</label><div class="cp-wrap"><input type="color" id="daColor" value="' + a.color + '"><input class="inp" id="daColorHex" value="' + a.color + '"></div></div>' +
          '</div>' +
          '<div class="frow">' +
            '<div class="fg"><label>هدف أسبوعي (دقيقة · 0 = بلا هدف)</label><input class="inp num" id="daWk" type="number" min="0" max="10080" value="' + (a.weeklyTargetMin || 0) + '"></div>' +
            '<div class="fg"><label>مربعات يومية في الجدول الأسبوعي</label><input class="inp num" id="daDaily" type="number" min="1" max="12" value="' + (a.dailyTargetBlocks || 3) + '"></div>' +
          '</div>' +
          '<div class="fg"><label>مهام / خطوات فرعية</label>' +
            (subs || '<div style="font-size:11px;color:var(--ink3);margin-bottom:6px">لا توجد خطوات فرعية بعد.</div>') +
            '<div style="display:flex;gap:6px;margin-top:4px"><input class="inp sm" id="newSubIn" placeholder="أضف خطوة فرعية…"><button class="btn sm" id="addSubBtn" data-act-id="' + S.esc(a.id) + '">إضافة</button></div>' +
          '</div>' +
          '<div class="fg"><label>ملاحظات (يدعم Markdown)</label><textarea class="inp" id="daNotes">' + S.esc(a.notes) + '</textarea></div>' +
          (a.notes ? '<div class="md">' + S.mdSafe(a.notes) + '</div>' : '') +
          studySection +
        '</div>' +
        '<div class="df">' +
          '<button class="btn dg" data-act-del="' + S.esc(a.id) + '" style="margin-inline-end:auto">حذف النشاط</button>' +
          '<button class="btn gh" data-close-drawer="1">إغلاق</button>' +
          '<button class="btn pri" id="saveActDrawer" data-id="' + S.esc(a.id) + '">حفظ</button>' +
        '</div>' +
      '</div>';
  }

  G.WorkOSUI_Activities = {
    renderActivities: renderActivities,
    renderBlockDrawer: renderBlockDrawer,
    renderActivityDrawer: renderActivityDrawer
  };
})(window);
