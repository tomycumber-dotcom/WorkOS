/**
 * WorkOS v2.0 — Active Brush Bar
 * Select Session Mode (color) + optional active Branch/Item ONCE,
 * then paint rapidly across the Hobonichi grid with zero blocking popups.
 */
(function (global) {
  const PRESET_SWATCHES = [
    { bg: '#CFE5F2', ink: '#3F708A' },
    { bg: '#D3EBDC', ink: '#3E7555' },
    { bg: '#F3D5E1', ink: '#8B4D68' },
    { bg: '#F5E5C6', ink: '#86652D' },
    { bg: '#E1DAF3', ink: '#5A4B88' },
    { bg: '#EFE0D6', ink: '#7D5A44' }
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createBrushBar(container, store) {
    let showAddMode = false;
    let pickedBg = PRESET_SWATCHES[0].bg;
    let pickedInk = PRESET_SWATCHES[0].ink;

    const icon = global.WorkOSIcons.icon;
    const Schema = global.WorkOSSchema;

    function render() {
      const state = store.getState();
      const session = store.getSession();
      const activeAct = state.activities.find((a) => a.id === session.activeActivityId && !a.archived)
        || state.activities.find((a) => !a.archived)
        || null;

      if (activeAct && session.activeActivityId !== activeAct.id) {
        session.activeActivityId = activeAct.id;
      }

      const visibleModes = Schema.getModesForActivity(state, activeAct);
      if (!session.eraser && !session.activeModeId && visibleModes.length > 0) {
        session.activeModeId = visibleModes[0].id;
      }

      const branches = activeAct ? (activeAct.branches || []) : [];
      const activeBranch = branches.find((b) => b.id === session.activeBranchId) || null;
      const items = activeBranch ? (activeBranch.items || []) : [];

      let spotHtml = '';
      if (session.spotlight.type !== 'none' && session.spotlight.id) {
        let label = 'تصفية إبراز';
        if (session.spotlight.type === 'activity') {
          const a = state.activities.find((x) => x.id === session.spotlight.id);
          label = a ? 'إبراز: ' + a.name : label;
        } else if (session.spotlight.type === 'branch') {
          for (const a of state.activities) {
            const b = (a.branches || []).find((x) => x.id === session.spotlight.id);
            if (b) { label = 'إبراز فرع: ' + b.name; break; }
          }
        } else if (session.spotlight.type === 'item') {
          for (const a of state.activities) {
            for (const b of (a.branches || [])) {
              const it = (b.items || []).find((x) => x.id === session.spotlight.id);
              if (it) { label = 'إبراز درس: ' + it.name; break; }
            }
          }
        }
        spotHtml = `<button class="spotlight-pill" type="button" data-action="clear-spot">${esc(label)} ${icon('close', 'sm')}</button>`;
      }

      const modesHtml = visibleModes.map((m) => {
        const isActive = !session.eraser && session.activeModeId === m.id;
        return `<button type="button" class="mode-chip ${isActive ? 'active' : ''}" data-mode-id="${esc(m.id)}">
          <span class="mode-dot" style="background:${esc(m.color)}"></span>
          <span>${esc(m.name)}</span>
        </button>`;
      }).join('');

      const presetBtn = state.modes.length === 0
        ? `<button type="button" class="btn" data-action="load-preset">قالب افتراضي (تعلّم/تطبيق/مراجعة)</button>`
        : '';

      const addFormHtml = showAddMode ? `
        <form class="inline-add-form" data-form="add-mode">
          <input class="input-bare" name="modeName" type="text" placeholder="اسم نوع الجلسة (مثال: قراءة، حل تمارين...)" required style="min-width:190px; background:var(--bg-elevated); border-color:var(--border-hairline);" />
          <div class="swatch-row">
            ${PRESET_SWATCHES.map((sw) => `
              <button type="button" class="swatch-btn ${pickedBg === sw.bg ? 'selected' : ''}"
                data-swatch-bg="${esc(sw.bg)}" data-swatch-ink="${esc(sw.ink)}"
                style="background:${esc(sw.bg)}" aria-label="لون ${esc(sw.bg)}"></button>
            `).join('')}
          </div>
          <input type="color" name="customColor" value="${esc(pickedBg)}" title="لون مخصّص" />
          <button class="btn btn-primary" type="submit">إضافة</button>
          <button class="btn" type="button" data-action="cancel-mode">إلغاء</button>
        </form>
      ` : '';

      const branchOptions = `<option value="">بدون فرع (عام)</option>` +
        branches.map((b) => `<option value="${esc(b.id)}" ${session.activeBranchId === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('');

      const itemOptions = `<option value="">بدون درس محدد</option>` +
        items.map((it) => `<option value="${esc(it.id)}" ${session.activeItemId === it.id ? 'selected' : ''}>${esc(it.name)}</option>`).join('');

      container.innerHTML = `
        <div class="brush-bar">
          <div class="brush-row">
            <div class="brush-modes">
              <span class="section-label">الفرشاة:</span>
              ${modesHtml}
              <button type="button" class="icon-btn ${session.eraser ? 'active' : ''}" data-action="toggle-eraser" title="ممحاة" aria-label="ممحاة">${icon('eraser', 'sm')}</button>
              <button type="button" class="icon-btn" data-action="open-add-mode" title="إضافة نوع جلسة" aria-label="إضافة نوع جلسة">${icon('plus', 'sm')}</button>
              ${presetBtn}
            </div>
            <div class="brush-context">
              ${spotHtml}
              ${activeAct && branches.length > 0 ? `
                <select class="brush-select" data-select="branch" aria-label="الفرع النشط">${branchOptions}</select>
                ${items.length > 0 ? `<select class="brush-select" data-select="item" aria-label="الدرس النشط">${itemOptions}</select>` : ''}
              ` : ''}
            </div>
          </div>
          ${addFormHtml}
        </div>
      `;

      bindEvents();
    }

    function bindEvents() {
      container.querySelectorAll('[data-mode-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.setSession({ activeModeId: btn.dataset.modeId, eraser: false }, 'brush');
        });
      });

      const eraserBtn = container.querySelector('[data-action="toggle-eraser"]');
      if (eraserBtn) {
        eraserBtn.addEventListener('click', () => {
          store.setSession({ eraser: !store.getSession().eraser }, 'brush');
        });
      }

      const openAdd = container.querySelector('[data-action="open-add-mode"]');
      if (openAdd) {
        openAdd.addEventListener('click', () => { showAddMode = !showAddMode; render(); });
      }

      const cancelAdd = container.querySelector('[data-action="cancel-mode"]');
      if (cancelAdd) {
        cancelAdd.addEventListener('click', () => { showAddMode = false; render(); });
      }

      const presetBtn = container.querySelector('[data-action="load-preset"]');
      if (presetBtn) {
        presetBtn.addEventListener('click', () => {
          const preset = Schema.createStarterModesPreset();
          store.mutate((s) => { s.modes.push(...preset); }, 'mode:preset');
          if (preset[0]) store.setSession({ activeModeId: preset[0].id, eraser: false }, 'brush');
        });
      }

      const clearSpot = container.querySelector('[data-action="clear-spot"]');
      if (clearSpot) {
        clearSpot.addEventListener('click', () => { store.toggleSpotlight('none', null); });
      }

      container.querySelectorAll('[data-swatch-bg]').forEach((sw) => {
        sw.addEventListener('click', () => {
          pickedBg = sw.dataset.swatchBg;
          pickedInk = sw.dataset.swatchInk;
          const colorInput = container.querySelector('input[name="customColor"]');
          if (colorInput) colorInput.value = pickedBg;
          container.querySelectorAll('.swatch-btn').forEach((x) => x.classList.remove('selected'));
          sw.classList.add('selected');
        });
      });

      const form = container.querySelector('[data-form="add-mode"]');
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const name = form.modeName.value.trim();
          if (!name) return;
          const color = form.customColor.value || pickedBg;
          const m = store.addMode({ name, color, inkColor: '#1F2024', scope: 'global' });
          showAddMode = false;
          store.setSession({ activeModeId: m.id, eraser: false }, 'brush');
        });
      }

      const bSel = container.querySelector('[data-select="branch"]');
      if (bSel) {
        bSel.addEventListener('change', () => {
          store.setSession({ activeBranchId: bSel.value || null, activeItemId: null }, 'brush');
        });
      }

      const iSel = container.querySelector('[data-select="item"]');
      if (iSel) {
        iSel.addEventListener('change', () => {
          store.setSession({ activeItemId: iSel.value || null }, 'brush');
        });
      }
    }

    return { render };
  }

  global.WorkOSBrushBar = { createBrushBar };
})(typeof window !== 'undefined' ? window : globalThis);
