/**
 * WorkOS v2.0 — Calm Analytics & Long-Range Monthly 1:1 Heatmap
 * Readable summary + expandable Activity -> Branch -> Item breakdown
 * + HabitKit-inspired multi-month pixel heatmap + Print button.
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
    const expanded = new Set();
    let monthsBack = 5;

    function render() {
      const state = store.getState();
      const session = store.getSession();
      const endKey = session.windowEndKey || Schema.toDateKey(new Date());
      const dateKeys = Schema.getRollingWindow(endKey, state.settings.windowDays || 7);
      const summary = Analytics.getWindowSummary(state, dateKeys);
      const allActivities = state.activities;

      const deltaSign = summary.deltaMinutes > 0 ? '+' : '';
      const deltaText = summary.deltaMinutes === 0
        ? 'مطابق للفترة السابقة'
        : deltaSign + Analytics.formatMinutes(Math.abs(summary.deltaMinutes)) + (summary.deltaMinutes > 0 ? ' زيادة' : ' أقل');

      const breakdowns = allActivities.map((a) => Analytics.getActivityBreakdown(state, a.id, dateKeys)).filter(Boolean);
      const maxActMin = Math.max(1, ...breakdowns.map((b) => b.totalMinutes));

      const breakdownHtml = breakdowns.map((bd) => {
        const isOpen = expanded.has(bd.activityId);
        const pct = Math.round((bd.totalMinutes / maxActMin) * 100);
        const hasBranches = bd.branches && bd.branches.length > 0;

        const childrenHtml = (isOpen && hasBranches) ? `
          <div class="bd-children">
            ${bd.branches.map((br) => `
              <div>
                <div class="bd-sub-row">
                  <span>${esc(br.name)}</span>
                  <span class="tabular-nums">${esc(Analytics.formatMinutes(br.minutes))} (${br.percent}%)</span>
                </div>
                ${(br.items || []).map((it) => `
                  <div class="bd-item-row">
                    <span>• ${esc(it.name)}</span>
                    <span class="tabular-nums">${esc(Analytics.formatMinutes(it.minutes))}</span>
                  </div>
                `).join('')}
              </div>
            `).join('')}
            ${bd.unassignedMinutes > 0 ? `
              <div class="bd-sub-row">
                <span>عام (بدون فرع)</span>
                <span class="tabular-nums">${esc(Analytics.formatMinutes(bd.unassignedMinutes))}</span>
              </div>
            ` : ''}
          </div>
        ` : '';

        return `
          <div class="bd-row">
            <button type="button" class="bd-head" data-bd-toggle="${esc(bd.activityId)}">
              <span style="display:flex; align-items:center; gap:7px;">
                <span class="act-color-bar" style="background:${esc(bd.color || '#2F6FEB')}"></span>
                <span>${esc(bd.name)}</span>
                ${hasBranches ? `<span class="muted">${isOpen ? '▾' : '▸'}</span>` : ''}
              </span>
              <span class="tabular-nums" style="font-weight:500;">${esc(bd.formattedTotal)}</span>
            </button>
            <div class="bd-track">
              <div class="bd-fill" style="width:${pct}%; background:${esc(bd.color || '#2F6FEB')};"></div>
            </div>
            ${childrenHtml}
          </div>
        `;
      }).join('');

      const heatmapsHtml = allActivities.map((act) => {
        const hm = Analytics.getMonthlyHeatmap(state, act.id, monthsBack, endKey);
        const cells = hm.cells.map((c) => {
          const style = c.level > 0 ? `style="background:${esc(act.color || '#2F6FEB')}"` : '';
          return `<div class="hm-sq lvl-${c.level}" ${style} title="${esc(c.date + ' — ' + Analytics.formatMinutes(c.minutes))}"></div>`;
        }).join('');

        return `
          <div class="hm-item">
            <div class="hm-header">
              <div class="hm-title">
                <span class="act-color-bar" style="background:${esc(act.color || '#2F6FEB')}"></span>
                <span>${esc(act.name)}${act.archived ? ' (مؤرشف)' : ''}</span>
              </div>
              <div class="hm-meta tabular-nums">
                <span>${hm.activeDays} يوم نشط</span>
                <span>${esc(hm.formattedTotal)}</span>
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
            <h2 class="card-title" style="font-size:1.25rem;">التقدم والقراءة الطويلة</h2>
            <button type="button" class="btn" data-action="print-page">طباعة / PDF</button>
          </div>

          <section class="kpi-row">
            <div class="kpi-card">
              <span class="section-label">إجمالي آخر 7 أيام</span>
              <span class="kpi-value tabular-nums">${esc(summary.formattedTotal)}</span>
              <span class="kpi-delta ${summary.deltaMinutes > 0 ? 'up' : ''} tabular-nums">${esc(deltaText)}</span>
            </div>
            <div class="kpi-card">
              <span class="section-label">متوسط اليوم</span>
              <span class="kpi-value tabular-nums">${esc(Analytics.formatMinutes(summary.dailyAverage))}</span>
              <span class="kpi-delta">خلال النافذة الحالية</span>
            </div>
            <div class="kpi-card">
              <span class="section-label">الأيام النشطة</span>
              <span class="kpi-value tabular-nums">${summary.activeDays} / ${dateKeys.length}</span>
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
            ${heatmapsHtml || '<div class="muted">أضف نشاطاً وابدأ التلوين لعرض شبكة التقدم الشهرية.</div>'}
          </section>

          <section class="breakdown-card">
            <div class="section-label" style="font-size:var(--fs-section); color:var(--text-primary); font-weight:600;">تفصيل الوقت (اضغط على النشاط لعرض الفروع والدروس)</div>
            ${breakdownHtml || '<div class="muted">لا توجد بيانات مسجّلة بعد.</div>'}
          </section>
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
