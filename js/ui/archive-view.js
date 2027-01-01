/**
 * WorkOS — Manual Archive Shelf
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
    const icon = () => global.WorkOSIcons.icon;

    function render() {
      const ico = icon();
      const state = store.getState();
      const archived = (state.activities || []).filter((a) => a.archived);

      if (archived.length === 0) {
        container.innerHTML = `
          <section class="paper-card empty-state">
            <div style="color:var(--text-muted);">${ico('archive', 'lg')}</div>
            <h3>الأرشيف فارغ</h3>
            <div class="muted">لا يُخفى أي نشاط تلقائياً. لنقل نشاط منتهٍ إلى هنا، افتح إعداداته من الشريط الجانبي واضغط «نقل إلى الأرشيف».</div>
          </section>
        `;
        return;
      }

      const rows = archived.map((a) => {
        const totalSq = (state.squares || []).filter((q) => q.activityId === a.id).length;
        const mins = totalSq * (Number(a.unitMin) || 15);
        const archDate = a.archivedAt ? new Date(a.archivedAt).toLocaleDateString('ar-MA') : '';
        return `
          <div class="task-row">
            <span class="hobo-act-swatch" style="background:${esc(a.color || '#4A6B56')}"></span>
            <div class="task-body">
              <div class="task-title" style="font-weight:var(--fw-semibold);">${esc(a.name)}</div>
              <div class="task-meta">
                <span class="task-tag font-num">${esc(Analytics.formatMinutes(mins))} · ${totalSq} مربع</span>
                ${archDate ? `<span class="muted">أُرشف في ${esc(archDate)}</span>` : ''}
              </div>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              <button type="button" class="btn btn-sm" data-restore-act="${esc(a.id)}">${ico('restore', 'sm')}<span>استعادة</span></button>
              <button type="button" class="icon-btn" data-del-arch="${esc(a.id)}" title="حذف نهائي" aria-label="حذف نهائي">${ico('trash', 'sm')}</button>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <section class="paper-card">
          <div class="card-header-row" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title" style="font-size:1.25rem;">الأنشطة المؤرشفة (${archived.length})</h2>
              <div class="card-subtitle">سجلاتك التاريخية محفوظة بالكامل ويمكنك استعادتها في أي وقت</div>
            </div>
          </div>
          <div class="task-list">${rows}</div>
        </section>
      `;

      container.querySelectorAll('[data-restore-act]').forEach((b) => {
        b.addEventListener('click', () => store.restoreActivity(b.dataset.restoreAct));
      });

      container.querySelectorAll('[data-del-arch]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.dataset.delArch;
          if (!confirm('حذف هذا النشاط المؤرشف نهائياً مع كافة مربعاته؟')) return;
          store.mutate((s) => {
            s.activities = s.activities.filter((a) => a.id !== id);
            s.squares = s.squares.filter((q) => q.activityId !== id);
          }, 'activity:delete');
        });
      });
    }

    return { render };
  }

  global.WorkOSArchiveView = { createArchiveView };
})(typeof window !== 'undefined' ? window : globalThis);
