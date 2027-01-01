/**
 * WorkOS v2.0 — Manual Archive View
 * Activities only appear here when manually archived by the user.
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createArchiveView(container, store) {
    const Analytics = global.WorkOSAnalytics;

    function render() {
      const state = store.getState();
      const archived = state.activities.filter((a) => a.archived);

      if (archived.length === 0) {
        container.innerHTML = `
          <section class="paper-card empty-state">
            <div class="font-heading" style="font-size:1.25rem;">الأرشيف فارغ</div>
            <div class="muted">لا يُخفى أي نشاط تلقائياً. لنقل نشاط منتهٍ إلى هنا، افتح إعداداته من الشريط الجانبي واضغط «نقل إلى الأرشيف».</div>
          </section>
        `;
        return;
      }

      const rows = archived.map((a) => {
        const totalSq = state.squares.filter((q) => q.activityId === a.id).length;
        const mins = totalSq * (Number(a.unitMin) || 15);
        return `
          <div class="task-row">
            <span class="act-color-bar" style="background:${esc(a.color || '#2F6FEB')}"></span>
            <div class="task-body">
              <div class="task-title">${esc(a.name)}</div>
              <div class="task-meta tabular-nums">إجمالي محفوظ: ${esc(Analytics.formatMinutes(mins))} · ${totalSq} مربع</div>
            </div>
            <button type="button" class="btn" data-restore-act="${esc(a.id)}">استعادة للجدول</button>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <section class="paper-card">
          <h2 class="card-title" style="font-size:1.2rem; margin-bottom:10px;">الأنشطة المؤرشفة (${archived.length})</h2>
          <div class="task-list">${rows}</div>
        </section>
      `;

      container.querySelectorAll('[data-restore-act]').forEach((b) => {
        b.addEventListener('click', () => store.restoreActivity(b.dataset.restoreAct));
      });
    }

    return { render };
  }

  global.WorkOSArchiveView = { createArchiveView };
})(typeof window !== 'undefined' ? window : globalThis);
