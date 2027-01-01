/**
 * WorkOS — Side-Peek Drawer
 * Notes for Day, Activity-Week, or individual Square (with dynamic Branch -> Item refresh),
 * plus full Activity Settings (Domain, color swatches, delete/archive).
 */
(function (global) {
  const MILDLINER_PRESETS = [
    '#4A6B56',
    '#6C98B4',
    '#C76F45',
    '#D6A856',
    '#C9858C',
    '#8E84B5'
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSidePeek(container, store) {
    const icon = () => global.WorkOSIcons.icon;
    let current = null;

    function close() {
      current = null;
      container.classList.remove('open');
      container.innerHTML = '';
    }

    function openShell(title, bodyHtml) {
      const ico = icon();
      container.innerHTML = `
        <div class="side-peek-head">
          <h3 class="side-peek-title">${esc(title)}</h3>
          <button type="button" class="icon-btn" data-peek-close aria-label="إغلاق">${ico('close', 'sm')}</button>
        </div>
        <div class="side-peek-body">${bodyHtml}</div>
      `;
      container.classList.add('open');
      const closeBtn = container.querySelector('[data-peek-close]');
      if (closeBtn) closeBtn.addEventListener('click', close);
    }

    function openDayNote(dateKey) {
      current = { type: 'day', dateKey };
      const existing = (store.getState().notes.day || {})[dateKey] || '';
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
      const existing = (store.getState().notes.activityWeek || {})[activityId + '|' + endDateKey] || '';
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
      const initialItems = activeBranch ? (activeBranch.items || []) : [];

      openShell('تفاصيل المربع — ' + (act ? act.name : ''), `
        <div class="status-pill ${sq.inputType === 'pen' ? 'review' : 'neutral'}" style="align-self:flex-start;">
          <span class="font-num">${esc(sq.date)}</span>
          <span>·</span>
          <span>${sq.inputType === 'pen' ? 'قلم (ماركر)' : 'لمس (مسطّح)'}</span>
        </div>

        <div class="field-group">
          <label class="section-label" for="sqMode">نوع الجلسة</label>
          <select class="select" id="sqMode">
            ${(state.modes || []).map((m) => `<option value="${esc(m.id)}" ${m.id === sq.modeId ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
          </select>
        </div>

        ${branches.length > 0 ? `
          <div class="field-group">
            <label class="section-label" for="sqBranch">الفرع / الفصل</label>
            <select class="select" id="sqBranch">
              <option value="">بدون فرع</option>
              ${branches.map((b) => `<option value="${esc(b.id)}" ${b.id === sq.branchId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label class="section-label" for="sqItem">الدرس / الخطوة</label>
            <select class="select" id="sqItem" ${initialItems.length === 0 ? 'disabled' : ''}>
              <option value="">بدون درس</option>
              ${initialItems.map((it) => `<option value="${esc(it.id)}" ${it.id === sq.itemId ? 'selected' : ''}>${esc(it.name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}

        <div class="field-group">
          <label class="section-label" for="sqNote">ملاحظة الجلسة</label>
          <textarea class="textarea-bare" id="sqNote" placeholder="ماذا أنجزت في هذا المربع؟">${esc(sq.note || '')}</textarea>
        </div>

        <div style="display:flex; gap:8px; margin-top:4px;">
          <button class="btn btn-primary" type="button" id="saveSq" style="flex:1;">حفظ التغييرات</button>
          <button class="btn btn-danger-soft" type="button" id="delSq">حذف المربع</button>
        </div>
      `);

      // Dynamic Branch -> Item refresh (fixes stale dropdown bug)
      const branchSel = container.querySelector('#sqBranch');
      const itemSel = container.querySelector('#sqItem');
      if (branchSel && itemSel) {
        branchSel.addEventListener('change', () => {
          const picked = branches.find((b) => b.id === branchSel.value) || null;
          const nextItems = picked ? (picked.items || []) : [];
          itemSel.innerHTML = `<option value="">بدون درس</option>${nextItems.map((it) => `<option value="${esc(it.id)}">${esc(it.name)}</option>`).join('')}`;
          itemSel.disabled = nextItems.length === 0;
        });
      }

      container.querySelector('#saveSq').addEventListener('click', () => {
        store.mutate((s) => {
          const target = s.squares.find((q) => q.id === squareId);
          if (!target) return;
          const mEl = container.querySelector('#sqMode');
          if (mEl && mEl.value) target.modeId = mEl.value;
          if (branchSel) target.branchId = branchSel.value || null;
          if (itemSel) target.itemId = (branchSel && branchSel.value && itemSel.value) ? itemSel.value : null;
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
      const state = store.getState();
      const act = state.activities.find((a) => a.id === activityId);
      if (!act) return;
      const domains = state.domains || [];
      let pickedColor = act.color || MILDLINER_PRESETS[0];

      openShell('إعدادات النشاط', `
        <div class="field-group">
          <label class="section-label" for="edName">الاسم</label>
          <input class="input" id="edName" value="${esc(act.name)}" />
        </div>

        ${domains.length > 0 ? `
          <div class="field-group">
            <label class="section-label" for="edDomain">المجال</label>
            <select class="select" id="edDomain">
              <option value="">عام (بدون مجال)</option>
              ${domains.map((d) => `<option value="${esc(d.id)}" ${d.id === act.domainId ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}

        <div class="field-group">
          <label class="section-label" for="edType">نوع التتبع</label>
          <select class="select" id="edType">
            <option value="time" ${act.trackType === 'time' ? 'selected' : ''}>وقت (مربعات متساوية)</option>
            <option value="counter" ${act.trackType === 'counter' ? 'selected' : ''}>عدّاد كمّي</option>
            <option value="binary" ${act.trackType === 'binary' ? 'selected' : ''}>إنجاز يومي</option>
            <option value="project" ${act.trackType === 'project' ? 'selected' : ''}>مشروع</option>
          </select>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div class="field-group">
            <label class="section-label" for="edUnit">دقائق المربع</label>
            <input class="input font-num" id="edUnit" type="number" min="5" max="120" value="${esc(act.unitMin)}" />
          </div>
          <div class="field-group">
            <label class="section-label" for="edCap">السعة اليومية</label>
            <input class="input font-num" id="edCap" type="number" min="1" max="16" value="${esc(act.dailyCapacity)}" />
          </div>
        </div>

        <div class="field-group">
          <label class="section-label" for="edColor">لون النشاط</label>
          <div class="inline-color-swatches">
            ${MILDLINER_PRESETS.map((hex) => `
              <button type="button" class="swatch-btn ${pickedColor.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}" data-ed-swatch="${hex}" style="background:${hex};"></button>
            `).join('')}
            <input id="edColor" type="color" value="${esc(pickedColor)}" style="width:28px; height:24px; border:1px solid var(--border-subtle); border-radius:6px; padding:1px; background:var(--bg-surface); cursor:pointer;" />
          </div>
        </div>

        <div class="divider-hair"></div>

        <button class="btn btn-primary" type="button" id="saveAct">حفظ التعديلات</button>
        <button class="btn" type="button" id="archiveAct">نقل إلى الأرشيف (يدوياً)</button>
        <button class="btn btn-danger-soft" type="button" id="deleteAct">حذف النشاط نهائياً</button>
      `);

      const colorInput = container.querySelector('#edColor');
      container.querySelectorAll('[data-ed-swatch]').forEach((sw) => {
        sw.addEventListener('click', () => {
          pickedColor = sw.dataset.edSwatch;
          colorInput.value = pickedColor;
          container.querySelectorAll('[data-ed-swatch]').forEach((x) => x.classList.toggle('selected', x === sw));
        });
      });

      container.querySelector('#saveAct').addEventListener('click', () => {
        const dEl = container.querySelector('#edDomain');
        store.updateActivity(activityId, {
          name: container.querySelector('#edName').value,
          domainId: dEl ? (dEl.value || null) : act.domainId,
          trackType: container.querySelector('#edType').value,
          unitMin: Number(container.querySelector('#edUnit').value) || 15,
          dailyCapacity: Number(container.querySelector('#edCap').value) || 4,
          color: colorInput.value
        });
        close();
      });

      container.querySelector('#archiveAct').addEventListener('click', () => {
        store.archiveActivity(activityId);
        close();
      });

      container.querySelector('#deleteAct').addEventListener('click', () => {
        if (!confirm('حذف هذا النشاط نهائياً مع كافة مربعاته؟ يمكنك الأرشفة بدلاً من الحذف للحفاظ على السجل.')) return;
        store.mutate((s) => {
          s.activities = s.activities.filter((a) => a.id !== activityId);
          s.squares = s.squares.filter((q) => q.activityId !== activityId);
        }, 'activity:delete');
        close();
      });
    }

    return { openDayNote, openWeekNote, openSquare, openActivity, close };
  }

  global.WorkOSSidePeek = { createSidePeek };
})(typeof window !== 'undefined' ? window : globalThis);
