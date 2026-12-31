/* WorkOS UI — Settings, Artistic Notebook Customization & Data Management */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var E = G.WorkOSEngine;

  var THEMES = [
    { id: 'ink',      label: 'أزرق حبري', color: '#3B6E8C' },
    { id: 'sage',     label: 'زيتوني هادئ', color: '#4A7459' },
    { id: 'rose',     label: 'وردي مغبّر', color: '#9E5B6B' },
    { id: 'amber',    label: 'عنبر دافئ', color: '#A97435' },
    { id: 'sky',      label: 'سماوي ناعم', color: '#4673A8' },
    { id: 'lavender', label: 'لافندر', color: '#6E5C9B' }
  ];

  var PAPERS = [
    { id: 'dots',  label: 'نقطي · Bullet' },
    { id: 'ruled', label: 'مسطّر ناعم' },
    { id: 'grid',  label: 'شبكة خفيفة' },
    { id: 'plain', label: 'أبيض صافي' }
  ];

  function renderThemePickerHTML(state){
    var curT = (state.settings && state.settings.theme) || 'ink';
    var curP = (state.settings && state.settings.paper) || 'dots';
    var showQ = state.settings && state.settings.showQuote !== false;

    var tBtns = THEMES.map(function(t){
      return '<button class="t-chip ' + (curT === t.id ? 'on' : '') + '" data-set-theme="' + t.id + '">' +
        '<span class="t-swatch" style="background:' + t.color + '"></span>' +
        '<span>' + t.label + '</span>' +
      '</button>';
    }).join('');

    var pBtns = PAPERS.map(function(p){
      return '<button class="p-chip ' + (curP === p.id ? 'on' : '') + '" data-set-paper="' + p.id + '">' + p.label + '</button>';
    }).join('');

    return '<div class="fg"><label>لون الحبر واللمسات الجمالية (تبقى الورقة بيضاء)</label><div class="theme-grid">' + tBtns + '</div></div>' +
      '<div class="fg"><label>خامة خلفية الدفتر</label><div class="theme-grid">' + pBtns + '</div></div>' +
      '<div class="set-row"><span style="font-size:12px;font-weight:600">إظهار العبارة اليومية الملهمة</span><input type="checkbox" id="setShowQuote" ' + (showQ ? 'checked' : '') + '></div>';
  }

  function renderSettings(root){
    var state = E.getState();
    var bytes = G.WorkOSDB.estimateBytes(state);
    var sizeTxt = bytes > 1048576 ? (bytes / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

    root.innerHTML =
      '<div class="page-hd"><div><h1>الإعدادات والتخصيص</h1><p>خصّص ملمس دفترك وألوانه الخفيفة وأدِر بياناتك المحلية بحرية.</p></div></div>' +
      '<div class="set-grid">' +
        '<div class="paper set-card">' +
          '<h3>تخصيص الدفتر الفني</h3>' +
          renderThemePickerHTML(state) +
        '</div>' +

        '<div class="paper set-card">' +
          '<h3>تفضيلات يوم العمل</h3>' +
          '<div class="set-row">' +
            '<label for="setDailyGoal" style="font-size:12px;font-weight:700">الهدف اليومي (دقيقة)</label>' +
            '<input class="inp sm num" id="setDailyGoal" type="number" min="15" max="960" value="' + (state.settings.dailyGoalMin || 180) + '" style="width:96px">' +
          '</div>' +
          '<div class="set-row">' +
            '<span style="font-size:12px;font-weight:700">إصدار المخطط</span>' +
            '<span class="chip">workos-v' + S.SCHEMA_VERSION + '</span>' +
          '</div>' +
          (state.legacyArchive
            ? '<div class="set-row"><span style="font-size:11.5px;color:var(--ink2)">بيانات مستوردة من Learn OS v24</span><span class="chip ok">مؤرشفة بأمان</span></div>'
            : '') +
        '</div>' +

        '<div class="paper set-card">' +
          '<h3>حالة التخزين والنسخ الاحتياطي</h3>' +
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
          '<p style="font-size:11px;color:var(--ink3)">يدعم استيراد <b>WorkOS JSON</b> ونسخ <b>learn-os-v24 JSON</b> القديمة بأمان.</p>' +
        '</div>' +

        '<div class="paper set-card">' +
          '<h3>بدء مساحة نظيفة</h3>' +
          '<p style="font-size:12px;color:var(--ink2)">يمكنك مسح البيانات المحلية والبدء بدفتر أبيض جديد. يُنصح بتصدير نسخة JSON أولاً.</p>' +
          '<div><button class="btn sm dg" id="btnResetAll">مسح البيانات المحلية والبدء من الصفر</button></div>' +
        '</div>' +
      '</div>';
  }

  G.WorkOSUI_Settings = {
    renderSettings: renderSettings,
    renderThemePickerHTML: renderThemePickerHTML
  };
})(window);
