/**
 * WorkOS v2.0 — Side-Peek Drawer
 * Quiet notes for Day, Activity-Week, or individual Square, plus Activity Settings & Manual Archive.
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSidePeek(container, store) {
    const icon = global.WorkOSIcons.icon;
    let current = null;

    function close() {
      current = null;
      container.classList.remove('open');
      container.innerHTML = '';
    }

    function openShell(title, bodyHtml) {
      container.innerHTML = `
        <div class="side-peek-head">
          <h3 class="side-peek-title">${esc(title)}</h3>
          <button type="button" class="icon-btn" data-peek-close aria-label="إغلاق">${icon('close', 'sm')}</button>
        </div>
        <div class="side-peek-body">${bodyHtml}</div>
      `;
      container.classList.add('open');
      container.querySelector('[data-peek-close]').addEventListener('click', close);
    }

    function openDayNote(dateKey) {
      current = { type: 'day', dateKey };
      const existing = store.getState().notes.day[dateKey] || '';
      openShell('ملاحظة اليوم — ' + dateKey, `
        <div class="field-group">
          <label class="section-label" for="dayNoteTxt">ماذا أنجزت أو لاحظت اليوم؟</label>
          <textarea class="textarea-bare" id="dayNoteTxt" placeholder="اكتب ملاحظة هادئة...">${esc(existing)}</textarea>
        </div>
        <button class="btn btn-primary" type="button" id="saveDayNote">حفظ الملاحظة</button>
      `);
      container.querySelector('#saveDayNote').addEventListener('click', () => {
        store.setDayNote(dateKey, container.querySelector('#dayNoteTxt').value);
        close();
      });
    }

    function openWeekNote(activityId, endDateKey) {
      const act = store.getState().activities.find((a) => a.id === activityId);
      if (!act) return;
      const existing = store.getState().notes.activityWeek[activityId + '|' + endDateKey] || '';
      openShell('ملاحظة الأسبوع — ' + act.name, `
        <div class="field-group">
          <label class="section-label" for="weekNoteTxt">ملخّص قصير لهذا النشاط خلال آخر 7 أيام</label>
          <textarea class="textarea-bare" id="weekNoteTxt" placeholder="ملاحظة أسبوعية اختيارية...">${esc(existing)}</textarea>
        </div>
        <button class="btn btn-primary" type="button" id="saveWeekNote">حفظ</button>
      `);
      container.querySelector('#saveWeekNote').addEventListener('click', () => {
        store.setActivityWeekNote(activityId, endDateKey, container.querySelector('#weekNoteTxt').value);
        close();
      });
    }

    function openSquare(squareId) {
      const state = store.getState();
      const sq = state.squares.find((q) => q.id === squareId);
      if (!sq) return;
      const act = state.activities.find((a) => a.id === sq.activityId);
      const branches = act ? (act.branches || []) : [];
      const activeBranch = branches.find((b) => b.id === sq.branchId) || null;
      const items = activeBranch ? (activeBranch.items || []) : [];

      openShell('تفاصيل المربع — ' + (act ? act.name : ''), `
        <div class="muted tabular-nums">التاريخ: ${esc(sq.date)} · الإدخال: ${sq.inputType === 'pen' ? 'قلم (ماركر)' : 'تعبئة عادية'}</div>
        <div class="field-group">
          <label class="section-label" for="sqMode">نوع الجلسة</label>
          <select class="brush-select" id="sqMode" style="max-width:none;">
            ${state.modes.map((m) => `<option value="${esc(m.id)}" ${m.id === sq.modeId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
          </select>
        </div>
        ${branches.length > 0 ? `
          <div class="field-group">
            <label class="section-label" for="sqBranch">الفرع / الفصل</label>
            <select class="brush-select" id="sqBranch" style="max-width:none;">
              <option value="">بدون فرع</option>
              ${branches.map((b) => `<option value="${esc(b.id)}" ${b.id === sq.branchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="section-label" for="sqItem">الدرس / الخطوة</label>
            <select class="brush-select" id="sqItem" style="max-width:none;">
              <option value="">بدون درس</option>
              ${items.map((it) => `<option value="${esc(it.id)}" ${it.id === sq.itemId ? 'selected' : ''}>${esc(it.name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="field-group">
          <label class="section-label" for="sqNote">ملاحظة الجلسة</label>
          <textarea class="textarea-bare" id="sqNote" placeholder="ماذا أنجزت في هذا المربع؟">${esc(sq.note || '')}</textarea>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-primary" type="button" id="saveSq" style="flex:1;">حفظ التغييرات</button>
          <button class="btn" type="button" id="delSq">حذف المربع</button>
        </div>
      `);

      container.querySelector('#saveSq').addEventListener('click', () => {
        store.mutate((s) => {
          const target = s.squares.find((q) => q.id === squareId);
          if (!target) return;
          target.modeId = container.querySelector('#sqMode').value;
          const bEl = container.querySelector('#sqBranch');
          const iEl = container.querySelector('#sqItem');
          if (bEl) target.branchId = bEl.value || null;
          if (iEl) target.itemId = iEl.value || null;
          target.note = container.querySelector('#sqNote').value;
        }, 'square:edit');
        close();
      });

      container.querySelector('#delSq').addEventListener('click', () => {
        store.eraseSquare(sq.activityId, sq.date, sq.slotIndex);
        close();
      });
    }

    function openActivity(activityId) {
      const act = store.getState().activities.find((a) => a.id === activityId);
      if (!act) return;

      openShell('إعدادات النشاط', `
        <div class="field-group">
          <label class="section-label" for="edName">الاسم</label>
          <input class="input-bare" id="edName" value="${esc(act.name)}" style="background:var(--bg-elevated); border-color:var(--border-hairline);" />
        </div>
        <div class="field-group">
          <label class="section-label" for="edType">نوع التتبع</label>
          <select class="brush-select" id="edType" style="max-width:none;">
            <option value="time" ${act.trackType === 'time' ? 'selected' : ''}>وقت (مربعات متساوية)</option>
            <option value="counter" ${act.trackType === 'counter' ? 'selected' : ''}>عدّاد كمّي</option>
            <option value="binary" ${act.trackType === 'binary' ? 'selected' : ''}>إنجاز يومي</option>
            <option value="project" ${act.trackType === 'project' ? 'selected' : ''}>مشروع</option>
          </select>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="field-group">
            <label class="section-label" for="edUnit">دقائق المربع</label>
            <input class="input-bare" id="edUnit" type="number" min="5" max="120" value="${esc(act.unitMin)}" style="background:var(--bg-elevated); border-color:var(--border-hairline);" />
          </div>
          <div class="field-group">
            <label class="section-label" for="edCap">السعة اليومية</label>
            <input class="input-bare" id="edCap" type="number" min="1" max="16" value="${esc(act.dailyCapacity)}" style="background:var(--bg-elevated); border-color:var(--border-hairline);" />
          </div>
        </div>
        <div class="field-group">
          <label class="section-label" for="edColor">لون النشاط</label>
          <input id="edColor" type="color" value="${esc(act.color || '#2F6FEB')}" style="width:44px; height:32px; border:1px solid var(--border-hairline); border-radius:8px; padding:2px;" />
        </div>
        <div class="divider-hair"></div>
        <button class="btn btn-primary" type="button" id="saveAct">حفظ التعديلات</button>
        <button class="btn" type="button" id="archiveAct">نقل إلى الأرشيف (يدوياً)</button>
      `);

      container.querySelector('#saveAct').addEventListener('click', () => {
        store.updateActivity(activityId, {
          name: container.querySelector('#edName').value,
          trackType: container.querySelector('#edType').value,
          unitMin: Number(container.querySelector('#edUnit').value) || 15,
          dailyCapacity: Number(container.querySelector('#edCap').value) || 4,
          color: container.querySelector('#edColor').value
        });
        close();
      });

      container.querySelector('#archiveAct').addEventListener('click', () => {
        store.archiveActivity(activityId);
        close();
      });
    }

    return { openDayNote, openWeekNote, openSquare, openActivity, close };
  }

  global.WorkOSSidePeek = { createSidePeek };
})(typeof window !== 'undefined' ? window : globalThis);
