/* WorkOS UI — Settings, Backup/Restore, Legacy v24 Import & Clean Reset */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var E = G.WorkOSEngine;

  function renderSettings(root){
    var state = E.getState();
    var bytes = G.WorkOSDB.estimateBytes(state);
    var sizeTxt = bytes > 1048576 ? (bytes / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

    root.innerHTML =
      '<div class="page-hd"><div><h1>الإعدادات والبيانات</h1><p>بياناتك محفوظة محلياً بالكامل على جهازك دون أي خوادم خارجية.</p></div></div>' +
      '<div class="set-grid">' +
        '<div class="paper set-card">' +
          '<h3>تفضيلات يوم العمل</h3>' +
          '<div class="set-row">' +
            '<label for="setDailyGoal" style="font-size:12px;font-weight:700">الهدف اليومي (دقيقة)</label>' +
            '<input class="inp sm num" id="setDailyGoal" type="number" min="15" max="960" value="' + (state.settings.dailyGoalMin || 180) + '" style="width:96px">' +
          '</div>' +
          '<div class="set-row">' +
            '<span style="font-size:12px;font-weight:700">إصدار مخطط البيانات</span>' +
            '<span class="chip">workos-v' + S.SCHEMA_VERSION + '</span>' +
          '</div>' +
          (state.legacyArchive
            ? '<div class="set-row"><span style="font-size:11.5px;color:var(--ink2)">بيانات مستوردة من Learn OS v24</span><span class="chip ok">مؤرشفة بأمان</span></div>'
            : '') +
        '</div>' +

        '<div class="paper set-card">' +
          '<h3>حالة التخزين المحلي</h3>' +
          '<div class="stat-mini">' +
            '<div><b class="num">' + sizeTxt + '</b><i>الحجم المستخدم</i></div>' +
            '<div><b class="num">' + state.activities.length + '</b><i>الأنشطة</i></div>' +
            '<div><b class="num">' + state.blocks.length + '</b><i>مربعات العمل</i></div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">' +
            '<button class="btn sm pri" id="btnExpJSON">' + S.icon('download') + ' تصدير JSON</button>' +
            '<button class="btn sm gh" id="btnExpCSV">' + S.icon('download') + ' تصدير CSV</button>' +
            '<button class="btn sm" id="btnImpJSON">' + S.icon('upload') + ' استيراد نسخة</button>' +
          '</div>' +
          '<p style="font-size:11px;color:var(--ink3)">الاستيراد يدعم ملفات <b>WorkOS JSON</b> وكذلك النسخ الاحتياطية القديمة <b>learn-os-v24 JSON</b> تلقائياً دون الكتابة فوق بياناتك القديمة.</p>' +
        '</div>' +

        '<div class="paper set-card">' +
          '<h3>بدء مساحة نظيفة</h3>' +
          '<p style="font-size:12px;color:var(--ink2)">يمكنك مسح جميع البيانات المحلية والبدء بورقة بيضاء فارغة. ننصح بتصدير نسخة JSON أولاً.</p>' +
          '<div><button class="btn sm dg" id="btnResetAll">مسح البيانات المحلية والبدء من الصفر</button></div>' +
        '</div>' +
      '</div>';
  }

  G.WorkOSUI_Settings = { renderSettings: renderSettings };
})(window);
