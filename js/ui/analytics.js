/* WorkOS UI — Review & Analytics (3 focused readings: Planned vs Actual, Share, Progress) */
(function(G){
  'use strict';
  var S = G.WorkOSSchema;
  var T = G.WorkOSTime;
  var E = G.WorkOSEngine;

  function renderAnalytics(root){
    var ui = E.getUI();
    var range = ui.analyticsRange || 7;
    var data = E.analyticsSummary(range);
    var tot = data.totals;

    var barSVG = drawPlannedActualSVG(data.keys, data.byDay);
    var shareHTML = drawShareList(data.byAct);

    root.innerHTML =
      '<div class="page-hd">' +
        '<div><h1>المراجعة والتحليلات</h1><p>مقارنة واضحة بين الوقت المخطط، الوقت الفعلي، والإنجاز الحقيقي.</p></div>' +
        '<div class="acts">' +
          '<div class="seg">' +
            '<button data-ana-range="7" class="' + (range === 7 ? 'on' : '') + '">7 أيام</button>' +
            '<button data-ana-range="30" class="' + (range === 30 ? 'on' : '') + '">30 يوماً</button>' +
            '<button data-ana-range="90" class="' + (range === 90 ? 'on' : '') + '">90 يوماً</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="kpi-strip">' +
        '<div class="kpi-box"><b class="num">' + T.formatMin(tot.actualMin) + '</b><i>إجمالي الوقت الفعلي</i></div>' +
        '<div class="kpi-box"><b class="num">' + T.formatMin(tot.plannedMin) + '</b><i>إجمالي الوقت المخطط</i></div>' +
        '<div class="kpi-box"><b class="num">' + tot.completed + ' / ' + tot.total + '</b><i>مربعات منجزة</i></div>' +
        '<div class="kpi-box"><b class="num">' + tot.completionRate + '%</b><i>نسبة الإنجاز الفعلي</i></div>' +
      '</div>' +
      '<div class="ana-grid">' +
        '<div class="paper ana-card">' +
          '<h3>المخطط مقابل الفعلي</h3>' +
          (tot.total ? barSVG : '<div class="empty"><p style="margin:0">لا توجد بيانات مسجلة في هذه الفترة بعد.</p></div>') +
        '</div>' +
        '<div class="paper ana-card">' +
          '<h3>توزيع الوقت حسب الأنشطة</h3>' +
          shareHTML +
        '</div>' +
      '</div>';
  }

  function drawPlannedActualSVG(keys, byDay){
    var W = 560, H = 220, pad = 28;
    var step = (W - pad * 2) / Math.max(1, keys.length);
    var maxMin = 60;
    keys.forEach(function(k){
      maxMin = Math.max(maxMin, byDay[k].plannedMin, Math.round(byDay[k].actualSec / 60));
    });
    var bars = '';
    keys.forEach(function(k, i){
      var d = byDay[k];
      var actM = Math.round(d.actualSec / 60);
      var x = pad + i * step + step * 0.16;
      var bw = Math.max(2, step * 0.30);
      var ph = Math.round((d.plannedMin / maxMin) * (H - pad * 2));
      var ah = Math.round((actM / maxMin) * (H - pad * 2));
      bars += '<rect x="' + x.toFixed(1) + '" y="' + (H - pad - ph) + '" width="' + bw.toFixed(1) + '" height="' + ph + '" rx="2" fill="#E5E7EB"><title>مخطط ' + k + ': ' + d.plannedMin + ' د</title></rect>';
      bars += '<rect x="' + (x + bw + 2).toFixed(1) + '" y="' + (H - pad - ah) + '" width="' + bw.toFixed(1) + '" height="' + ah + '" rx="2" fill="#2563EB"><title>فعلي ' + k + ': ' + actM + ' د</title></rect>';
      if (keys.length <= 10 || i % Math.ceil(keys.length / 7) === 0){
        bars += '<text x="' + (x + bw).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="#6B7280">' + T.formatShortDate(k) + '</text>';
      }
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '">' +
      '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" stroke="#D1D5DB" stroke-width="1"/>' +
      bars +
    '</svg>' +
    '<div style="display:flex;gap:14px;font-size:11px;color:var(--ink2)">' +
      '<span><span class="dot" style="background:#E5E7EB;margin-inline-end:4px"></span>مخطط</span>' +
      '<span><span class="dot" style="background:#2563EB;margin-inline-end:4px"></span>فعلي</span>' +
    '</div>';
  }

  function drawShareList(byAct){
    var ids = Object.keys(byAct);
    var totalSec = ids.reduce(function(acc, id){ return acc + byAct[id].actualSec; }, 0);
    if (!ids.length){
      return '<div class="empty"><p style="margin:0">ابدأ بتسجيل مربعات عمل لترى توزيع وقتك هنا.</p></div>';
    }
    ids.sort(function(a, b){ return byAct[b].actualSec - byAct[a].actualSec; });
    return ids.map(function(id){
      var act = E.findActivity(id) || { name: '—', color: '#6B7280' };
      var s = byAct[id];
      var mins = Math.round(s.actualSec / 60);
      var pct = totalSec > 0 ? Math.round((s.actualSec / totalSec) * 100) : 0;
      return '<div style="margin-bottom:8px">' +
        '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:4px">' +
          '<span class="dot" style="background:' + act.color + '"></span>' +
          '<b style="flex:1">' + S.esc(act.name) + '</b>' +
          '<span class="num" style="color:var(--ink2)">' + T.formatMin(mins) + ' (' + pct + '%)</span>' +
        '</div>' +
        '<div class="bar"><span style="width:' + pct + '%;background:' + act.color + '"></span></div>' +
      '</div>';
    }).join('');
  }

  G.WorkOSUI_Analytics = { renderAnalytics: renderAnalytics };
})(window);
