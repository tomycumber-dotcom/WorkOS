/**
 * WorkOS — Complete Settings View
 * Independent Font Pickers, Dynamic Session Modes Manager (Mildliner defaults),
 * Botanical Ink Stamps Controls, JSON Export/Import, and Optional learn-os-v24 Migration.
 */
(function (global) {
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSettingsView(container, store, stickersLayer) {
    const fonts = global.WorkOSFonts;
    const Migrate = global.WorkOSMigrateV24;
    const icon = () => global.WorkOSIcons.icon;
    let statusMsg = '';

    function render() {
      const ico = icon();
      const state = store.getState();
      const curFonts = state.settings.fonts || { headingId: 'readex', uiId: 'readex', monoId: 'jetbrains' };
      const hasLegacy = Migrate && Migrate.detectLegacyInStorage();

      const modesHtml = (state.modes || []).map((m) => `
        <div class="mode-mgmt-row">
          <input type="color" data-mode-color="${esc(m.id)}" value="${esc(m.color)}" style="width:30px; height:30px; border:1px solid var(--border-subtle); border-radius:8px; padding:2px; background:var(--bg-canvas); cursor:pointer;" />
          <input class="input" data-mode-name="${esc(m.id)}" value="${esc(m.name)}" style="flex:1; padding:6px 10px;" />
          <button type="button" class="btn btn-sm" data-mode-hide="${esc(m.id)}">${m.hidden ? 'إظهار' : 'إخفاء'}</button>
          <button type="button" class="icon-btn" data-mode-del="${esc(m.id)}" title="حذف">${ico('trash', 'sm')}</button>
        </div>
      `).join('');

      const stickerButtons = (stickersLayer && stickersLayer.BUILTIN_STICKERS ? stickersLayer.BUILTIN_STICKERS : []).map((st) => `
        <button type="button" class="sticker-pick-btn" data-add-sticker="${esc(st.id)}" title="${esc(st.label)}">${st.svg}</button>
      `).join('');

      container.innerHTML = `
        <div class="settings-stack">
          ${statusMsg ? `<div class="paper-card compact" style="border-color:var(--accent-sage); background:var(--accent-sage-soft); color:var(--accent-sage); font-weight:var(--fw-medium);">${esc(statusMsg)}</div>` : ''}

          <section class="paper-card">
            <h2 class="card-title" style="font-size:1.2rem;">مكتبة الخطوط</h2>
            <p class="card-subtitle">اختر خط العناوين وخط الجداول والأرقام بشكل مستقل.</p>
            <div class="divider-hair"></div>
            <div class="font-picker-grid">
              <div>
                <label class="section-label" for="hPick">خط العناوين</label>
                <select class="select" id="hPick"></select>
              </div>
              <div>
                <label class="section-label" for="uPick">خط الواجهة والجداول</label>
                <select class="select" id="uPick"></select>
              </div>
              <div>
                <label class="section-label" for="mPick">خط الأرقام والوقت</label>
                <select class="select" id="mPick"></select>
              </div>
            </div>
          </section>

          <section class="paper-card">
            <div class="card-header-row">
              <div>
                <h2 class="card-title" style="font-size:1.2rem;">إدارة أنواع الجلسات</h2>
                <p class="card-subtitle">عدّل الاسم أو اللون (بطابع Mildliner) أو أخفِ/احذف أي نوع بحرية كاملة.</p>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-action="add-new-mode">${ico('plus', 'sm')}<span>نوع جديد</span></button>
            </div>
            <div class="divider-hair"></div>
            ${modesHtml || '<div class="muted">لا توجد أنواع جلسات بعد.</div>'}
          </section>

          <section class="paper-card">
            <div class="card-header-row">
              <div>
                <h2 class="card-title" style="font-size:1.2rem;">الأختام النباتية والملصقات</h2>
                <p class="card-subtitle">أختام حبرية هادئة (مستوحاة من الدفاتر الورقية) يمكنك سحبها بحرية في الهوامش.</p>
              </div>
              <button type="button" class="btn btn-sm" data-action="toggle-stickers">${state.settings.showStickers === false ? 'إظهار الأختام' : 'إخفاء الأختام'}</button>
            </div>
            <div class="divider-hair"></div>
            <div class="sticker-picker-grid">
              ${stickerButtons}
              <label class="btn btn-sm" style="cursor:pointer;">
                ${ico('upload', 'sm')}<span>رفع صورة ملصق</span>
                <input type="file" id="stickerUpload" accept="image/png,image/webp,image/svg+xml" style="display:none;" />
              </label>
            </div>
          </section>

          <section class="paper-card">
            <h2 class="card-title" style="font-size:1.2rem;">البيانات والنسخ الاحتياطي</h2>
            <p class="card-subtitle">كل بياناتك محفوظة محلياً داخل جهازك (المربعات والمهام في localStorage والوسائط في IndexedDB).</p>
            <div class="divider-hair"></div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-action="export-json">${ico('download', 'sm')}<span>تصدير نسخة JSON</span></button>
              <label class="btn btn-sm" style="cursor:pointer;">
                ${ico('upload', 'sm')}<span>استيراد JSON</span>
                <input type="file" id="importJsonFile" accept="application/json" style="display:none;" />
              </label>
              ${hasLegacy ? '<button type="button" class="btn btn-sm" data-action="migrate-v24">استيراد اختياري من learn-os-v24</button>' : ''}
              <button type="button" class="btn btn-danger-soft btn-sm" data-action="reset-all">${ico('trash', 'sm')}<span>بدء دفتر فارغ جديد</span></button>
            </div>
          </section>
        </div>
      `;

      bindEvents(curFonts);
    }

    function bindEvents(curFonts) {
      const h = container.querySelector('#hPick');
      const u = container.querySelector('#uPick');
      const m = container.querySelector('#mPick');
      if (fonts) {
        fonts.HEADING_FONTS.forEach((f) => h.add(new Option(f.name, f.id)));
        fonts.UI_FONTS.forEach((f) => u.add(new Option(f.name, f.id)));
        fonts.MONO_FONTS.forEach((f) => m.add(new Option(f.name, f.id)));
        h.value = curFonts.headingId;
        u.value = curFonts.uiId;
        m.value = curFonts.monoId;
        const saveF = () => {
          const next = { headingId: h.value, uiId: u.value, monoId: m.value };
          fonts.applyTypography(next);
          store.mutate((s) => { s.settings.fonts = next; }, 'fonts');
        };
        h.addEventListener('change', saveF);
        u.addEventListener('change', saveF);
        m.addEventListener('change', saveF);
      }

      const addModeBtn = container.querySelector('[data-action="add-new-mode"]');
      if (addModeBtn) {
        addModeBtn.addEventListener('click', () => {
          store.addMode({ name: 'نوع جديد', color: '#6EA383', inkColor: '#274E38', scope: 'global' });
        });
      }

      container.querySelectorAll('[data-mode-color]').forEach((inp) => {
        inp.addEventListener('change', () => store.updateMode(inp.dataset.modeColor, { color: inp.value }));
      });
      container.querySelectorAll('[data-mode-name]').forEach((inp) => {
        inp.addEventListener('change', () => store.updateMode(inp.dataset.modeName, { name: inp.value }));
      });
      container.querySelectorAll('[data-mode-hide]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cur = store.getState().modes.find((x) => x.id === btn.dataset.modeHide);
          if (cur) store.updateMode(cur.id, { hidden: !cur.hidden });
        });
      });
      container.querySelectorAll('[data-mode-del]').forEach((btn) => {
        btn.addEventListener('click', () => store.deleteMode(btn.dataset.modeDel));
      });

      const toggleStickers = container.querySelector('[data-action="toggle-stickers"]');
      if (toggleStickers) {
        toggleStickers.addEventListener('click', () => {
          store.mutate((s) => { s.settings.showStickers = s.settings.showStickers === false; }, 'sticker:toggle');
        });
      }
      container.querySelectorAll('[data-add-sticker]').forEach((btn) => {
        btn.addEventListener('click', () => { if (stickersLayer) stickersLayer.addBuiltin(btn.dataset.addSticker); });
      });
      const stUpload = container.querySelector('#stickerUpload');
      if (stUpload) {
        stUpload.addEventListener('change', () => {
          const file = stUpload.files && stUpload.files[0];
          if (!file || file.size > 600 * 1024) {
            statusMsg = 'الرجاء اختيار صورة أصغر من 600KB للملصق.';
            render();
            return;
          }
          const reader = new FileReader();
          reader.onload = () => { if (stickersLayer) stickersLayer.addUpload(String(reader.result || '')); };
          reader.readAsDataURL(file);
        });
      }

      const expBtn = container.querySelector('[data-action="export-json"]');
      if (expBtn) {
        expBtn.addEventListener('click', () => {
          const blob = new Blob([store.exportStateJson()], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'workos-backup-' + global.WorkOSSchema.toDateKey(new Date()) + '.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          statusMsg = 'تم تصدير النسخة الاحتياطية بنجاح.';
          render();
        });
      }

      const impFile = container.querySelector('#importJsonFile');
      if (impFile) {
        impFile.addEventListener('change', () => {
          const file = impFile.files && impFile.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              store.importStateJson(String(reader.result || ''));
              statusMsg = 'تم استيراد البيانات بنجاح.';
            } catch (_) {
              statusMsg = 'الملف غير صالح للاستيراد.';
            }
            render();
          };
          reader.readAsText(file);
        });
      }

      const migBtn = container.querySelector('[data-action="migrate-v24"]');
      if (migBtn) {
        migBtn.addEventListener('click', () => {
          try {
            const res = Migrate.migrateFromStorage(store);
            statusMsg = 'تم الاستيراد: ' + res.importedActivities + ' نشاطاً و' + res.importedSquares + ' مربعاً (البيانات القديمة محفوظة).';
          } catch (e) {
            statusMsg = e.message || 'تعذّر الاستيراد.';
          }
          render();
        });
      }

      const resetBtn = container.querySelector('[data-action="reset-all"]');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          if (typeof confirm !== 'function' || confirm('هل تريد فعلاً مسح البيانات والبدء بدفتر فارغ جديد؟')) {
            store.resetAll();
            statusMsg = 'تمت إعادة الدفتر إلى حالة نظيفة.';
            render();
          }
        });
      }
    }

    return { render };
  }

  global.WorkOSSettingsView = { createSettingsView };
})(typeof window !== 'undefined' ? window : globalThis);
