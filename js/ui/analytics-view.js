/**
 * WorkOS — Calm Analytics, byMode Distribution & Long-Range Monthly 1:1 Heatmap
 * Readable KPI Bento cards + HabitKit-inspired 3/5/12 month heatmap
 * + expandable Activity -> Branch -> Item breakdown + Session Mode distribution (byMode).
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createAnalyticsView(container, store) {
    const Schema = global.WorkOSSchema;
    const Analytics = global.WorkOSAnalytics;
    const icon = () => global.WorkOSIcons.icon;
    const expanded = new Set();
    let monthsBack = 5;

    function render() {
      const ico = icon();
      const state = store.getState();
      const session = store.getSession();
      const endKey = session.windowEndKey || Schema.toDateKey(new Date());
      const dateKeys = Schema.getRollingWindow(endKey, state.settings.windowDays || 7);
      const summary = Analytics.getWindowSummary(state, dateKeys);
      const allActivities = state.activities || [];
      const modeMap = new Map((state.modes || []).map((m) => [m.id, m]));

      const deltaSign = summary.deltaMinutes > 0 ? '+' : '';
      const deltaCls = summary.deltaMinutes > 0 ? 'up' : (summary.deltaMinutes < 0 ? 'down' : '');
      const deltaText = summary.deltaMinutes === 0
        ? 'مطابق للفترة السابقة'
        : deltaSign + Analytics.formatMinutes(Math.abs(summary.deltaMinutes)) + (summary.deltaMinutes > 0 ? ' زيادة عن السابق' : ' أقل من السابق');

      // byMode Distribution (now surfaced cleanly!)
      const modeEntries = Object.entries(summary.byMode || {})
        .filter(([, mins]) => mins > 0)
        .sort((a, b) => b[1] - a[1]);

      const modesHtml = modeEntries.length > 0 ? modeEntries.map(([modeId, mins]) => {
        const m = modeMap.get(modeId);
        const name = m ? m.name : 'غير محدد';
        const color = m ? m.color : '#8D9085';
        const pct = summary.totalMinutes > 0 ? Math.round((mins / summary.totalMinutes) * 100) : 0;
        return `
          <div class="mode-dist-row">
            <div class="mode-dist-head">
              <span class="mode-dist-name">
                <span class="color-dot" style="background:${esc(color)};"></span>
                <span>${esc(name)}</span>
              </span>
              <span class="font-num muted">${esc(Analytics.formatMinutes(mins))} · ${pct}%</span>
            </div>
            <div class="mode-dist-track">
              <div class="mode-dist-fill" style="width:${pct}%; background:${esc(color)};"></div>
            </div>
          </div>
        `;
      }).join('') : '<div class="muted" style="padding:10px 0;">لوّن مربعات خلال آخر 7 أيام لعرض توزيع الوقت حسب نوع الجلسة.</div>';

      // Expandable Activity -> Branch -> Item Breakdown
      const breakdowns = allActivities.map((a) => Analytics.getActivityBreakdown(state, a.id, dateKeys)).filter(Boolean);
      const maxActMin = Math.max(1, ...breakdowns.map((b) => b.totalMinutes));

      const breakdownHtml = breakdowns.map((bd) => {
        const isOpen = expanded.has(bd.activityId);
        const pct = Math.round((bd.totalMinutes / maxActMin) * 100);
        const hasBranches = bd.branches && bd.branches.length > 0;
        const actModeEntries = Object.entries(bd.byMode || {}).filter(([, mins]) => mins > 0);
        const canExpand = hasBranches || actModeEntries.length > 0;

        const childrenHtml = (isOpen && canExpand) ? `
          <div class="bd-children">
            ${actModeEntries.length > 0 ? `
              <div class="bd-mode-pills">
                ${actModeEntries.map(([mid, mins]) => {
                  const m = modeMap.get(mid);
                  return `<span class="task-tag">
                    <span class="color-dot" style="background:${esc(m ? m.color : '#8D9085')}; width:7px; height:7px;"></span>
                    <span>${esc(m ? m.name : 'عام')}:</span>
                    <span class="font-num">${esc(Analytics.formatMinutes(mins))}</span>
                  </span>`;
                }).join('')}
              </div>
            ` : ''}
            ${bd.branches.map((br) => `
              <div>
                <div class="bd-sub-row">
                  <span>${esc(br.name)}</span>
                  <span class="font-num">${esc(Analytics.formatMinutes(br.minutes))} (${br.percent}%)</span>
                </div>
                ${(br.items || []).map((it) => `
                  <div class="bd-item-row">
                    <span>• ${esc(it.name)}</span>
                    <span class="font-num">${esc(Analytics.formatMinutes(it.minutes))}</span>
                  </div>
                `).join('')}
              </div>
            `).join('')}
            ${bd.unassignedMinutes > 0 && hasBranches ? `
              <div class="bd-sub-row">
                <span>عام (بدون فرع)</span>
                <span class="font-num">${esc(Analytics.formatMinutes(bd.unassignedMinutes))}</span>
              </div>
            ` : ''}
          </div>
        ` : '';

        return `
          <div class="bd-row">
            <button type="button" class="bd-head" data-bd-toggle="${esc(bd.activityId)}">
              <span style="display:flex; align-items:center; gap:8px;">
                <span class="hobo-act-swatch" style="background:${esc(bd.color || '#4A6B56')}"></span>
                <span>${esc(bd.name)}</span>
                ${canExpand ? `<span style="color:var(--text-muted); display:inline-flex;">${ico(isOpen ? 'chevronDown' : 'chevronLeft', 'sm')}</span>` : ''}
              </span>
              <span class="font-num" style="font-weight:600;">${esc(bd.formattedTotal)}</span>
            </button>
            <div class="bd-track">
              <div class="bd-fill" style="width:${pct}%; background:${esc(bd.color || '#4A6B56')};"></div>
            </div>
            ${childrenHtml}
          </div>
        `;
      }).join('');

      // Long-Range Monthly Heatmaps (1:1 rounded squares)
      const heatmapsHtml = allActivities.map((act) => {
        const hm = Analytics.getMonthlyHeatmap(state, act.id, monthsBack, endKey);
        const color = act.color || '#4A6B56';
        const cells = hm.cells.map((c) => {
          const style = c.level > 0 ? `style="background:${esc(color)}"` : '';
          return `<div class="hm-sq lvl-${c.level}" ${style} title="${esc(c.date + ' — ' + Analytics.formatMinutes(c.minutes))}"></div>`;
        }).join('');

        return `
          <div class="hm-item">
            <div class="hm-header">
              <div class="hm-title">
                <span class="color-dot" style="background:${esc(color)};"></span>
                <span>${esc(act.name)}${act.archived ? ' (مؤرشف)' : ''}</span>
              </div>
              <div class="hm-meta">
                <span class="font-num">${hm.activeDays} يوم نشط</span>
                <span class="font-num" style="font-weight:600; color:var(--text-primary);">${esc(hm.formattedTotal)}</span>
                <span class="hm-legend" aria-hidden="true">
                  <span>أقل</span>
                  <span class="hm-sq"></span>
                  <span class="hm-sq lvl-1" style="background:${esc(color)};"></span>
                  <span class="hm-sq lvl-2" style="background:${esc(color)};"></span>
                  <span class="hm-sq lvl-3" style="background:${esc(color)};"></span>
                  <span class="hm-sq lvl-4" style="background:${esc(color)};"></span>
                  <span>أكثر</span>
                </span>
              </div>
            </div>
            <div class="hm-grid-wrap">
              <div class="hm-grid">${cells}</div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="analytics-stack">
          <div class="card-header-row no-print">
            <div>
              <h2 class="card-title" style="font-size:1.3rem;">التقدم والقراءة الطويلة</h2>
              <div class="card-subtitle">صورة هادئة وواضحة لاستمراريتك خلال الفترة الحالية وعبر الأشهر</div>
            </div>
            <button type="button" class="btn btn-sm" data-action="print-page">${ico('print', 'sm')}<span>طباعة / PDF</span></button>
          </div>

          <section class="kpi-row">
            <div class="kpi-card">
              <span class="section-label">إجمالي آخر ${dateKeys.length} أيام</span>
              <span class="kpi-value font-num">${esc(summary.formattedTotal)}</span>
              <span class="kpi-delta ${deltaCls}">${esc(deltaText)}</span>
            </div>
            <div class="kpi-card">
              <span class="section-label">متوسط اليوم</span>
              <span class="kpi-value font-num">${esc(Analytics.formatMinutes(summary.dailyAverage))}</span>
              <span class="kpi-delta">خلال النافذة الحالية</span>
            </div>
            <div class="kpi-card">
              <span class="section-label">الأيام النشطة</span>
              <span class="kpi-value font-num">${summary.activeDays} / ${dateKeys.length}</span>
              <span class="kpi-delta">أيام فيها جلسات مسجّلة</span>
            </div>
          </section>

          <section class="heatmap-card">
            <div class="card-header-row">
              <div class="section-label" style="font-size:var(--fs-section); color:var(--text-primary); font-weight:600;">التقدم عبر الأشهر (مربعات 1:1)</div>
              <div class="task-filters no-print">
                ${[3, 5, 12].map((m) => `<button type="button" class="mode-chip ${monthsBack === m ? 'active' : ''}" data-hm-months="${m}">${m} أشهر</button>`).join('')}
              </div>
            </div>
            ${heatmapsHtml || '<div class="muted" style="padding:12px 0;">أضف نشاطاً وابدأ التلوين لعرض شبكة التقدم الشهرية.</div>'}
          </section>

          <div class="analytics-two-col">
            <section class="breakdown-card">
              <div class="section-label" style="font-size:var(--fs-section); color:var(--text-primary); font-weight:600;">تفصيل الوقت حسب النشاط</div>
              <div>${breakdownHtml || '<div class="muted">لا توجد بيانات مسجّلة بعد.</div>'}</div>
            </section>

            <section class="modes-summary-card">
              <div class="section-label" style="font-size:var(--fs-section); color:var(--text-primary); font-weight:600;">توزيع الوقت حسب نوع الجلسة</div>
              <div class="mode-dist-list">${modesHtml}</div>
            </section>
          </div>
        </div>
      `;

      bindEvents();
    }

    function bindEvents() {
      container.querySelectorAll('[data-bd-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.bdToggle;
          if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
          render();
        });
      });

      container.querySelectorAll('[data-hm-months]').forEach((btn) => {
        btn.addEventListener('click', () => {
          monthsBack = Number(btn.dataset.hmMonths) || 5;
          render();
        });
      });

      const printBtn = container.querySelector('[data-action="print-page"]');
      if (printBtn) {
        printBtn.addEventListener('click', () => {
          if (typeof window !== 'undefined' && window.print) window.print();
        });
      }
    }

    return { render };
  }

  global.WorkOSAnalyticsView = { createAnalyticsView };
})(typeof window !== 'undefined' ? window : globalThis);
