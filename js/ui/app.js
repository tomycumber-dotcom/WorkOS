/**
 * WorkOS v2.0 — Main Application Orchestrator (Phase 3 — Hardened)
 * Includes startup module check so a missing GitHub file shows a clear notice instead of a blank screen.
 */
(function (global) {
  function showFatalNotice(missingList, errText) {
    const host = document.getElementById('mainContent') || document.body;
    const listHtml = missingList.length
      ? '<ul style="margin:8px 0; padding-right:18px; line-height:1.8;">' + missingList.map((m) => '<li><code>' + m + '</code></li>').join('') + '</ul>'
      : '';
    const errHtml = errText ? '<pre style="white-space:pre-wrap; font-size:12px; opacity:0.85;">' + errText + '</pre>' : '';
    host.innerHTML =
      '<div class="paper-card" style="max-width:620px; margin:20px auto; border-color:#D97706;">' +
      '<h2 class="card-title">تعذّر تشغيل أحد الملفات المطلوبة</h2>' +
      '<p class="muted card-subtitle">تأكد من رفع الملفات التالية في مساراتها الصحيحة داخل GitHub ثم أعد تحميل الصفحة:</p>' +
      listHtml + errHtml +
      '</div>';
  }

  const REQUIRED = [
    ['WorkOSIcons', 'js/core/icons-pixel.js'],
    ['WorkOSFonts', 'js/core/font-library.js'],
    ['WorkOSSchema', 'js/core/schema.js'],
    ['WorkOSStore', 'js/storage/store.js'],
    ['WorkOSPointer', 'js/domain/input-pointer.js'],
    ['WorkOSAnalytics', 'js/domain/analytics.js'],
    ['WorkOSSidePeek', 'js/ui/side-peek.js'],
    ['WorkOSBrushBar', 'js/ui/brush-bar.js'],
    ['WorkOSSidebar', 'js/ui/sidebar.js'],
    ['WorkOSGridView', 'js/ui/grid-view.js'],
    ['WorkOSTodayPanel', 'js/ui/today-panel.js'],
    ['WorkOSTasksView', 'js/ui/tasks-view.js']
  ];

  const missing = REQUIRED.filter(([g]) => !global[g]).map(([, file]) => file);
  if (missing.length > 0) {
    showFatalNotice(missing, '');
    return;
  }

  try {
    const icon = global.WorkOSIcons.icon;
    const fonts = global.WorkOSFonts;
    const store = global.WorkOSStore.createStore();

    let activeTab = 'grid';

    const shell = document.getElementById('appShell');
    const sidebarBody = document.getElementById('sidebarScroll');
    const mainContent = document.getElementById('mainContent');
    const sidePeekEl = document.getElementById('sidePeek');
    const themeBtn = document.getElementById('themeToggle');
    const settingsBtn = document.getElementById('settingsBtn');
    const sidebarBtn = document.getElementById('toggleSidebar');

    const sidePeek = global.WorkOSSidePeek.createSidePeek(sidePeekEl, store);
    const sidebar = global.WorkOSSidebar.createSidebar(sidebarBody, store, sidePeek);

    let brushHost = null;
    let gridHost = null;
    let brushBar = null;
    let gridView = null;
    let tasksView = null;

    function applyTheme(t) {
      document.documentElement.setAttribute('data-theme', t);
      themeBtn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    }

    function initChrome() {
      sidebarBtn.innerHTML = icon('sidebar');
      settingsBtn.innerHTML = icon('settings');

      const tabMeta = {
        grid: { label: 'الجدول', icon: 'grid' },
        tasks: { label: 'المهام', icon: 'tasks' },
        analytics: { label: 'التقدم', icon: 'chart' },
        archive: { label: 'الأرشيف', icon: 'archive' }
      };

      document.querySelectorAll('.nav-tab').forEach((btn) => {
        const meta = tabMeta[btn.dataset.tab];
        if (!meta) return;
        btn.innerHTML = icon(meta.icon, 'sm') + '<span>' + meta.label + '</span>';
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      });

      sidebarBtn.addEventListener('click', () => {
        shell.classList.toggle('sidebar-collapsed');
      });

      themeBtn.addEventListener('click', () => {
        const next = store.getState().settings.theme === 'dark' ? 'light' : 'dark';
        store.mutate((s) => { s.settings.theme = next; }, 'theme');
        applyTheme(next);
      });

      settingsBtn.addEventListener('click', () => switchTab('settings'));

      const initSettings = store.getState().settings;
      applyTheme(initSettings.theme || 'light');
      fonts.applyTypography(initSettings.fonts || {});
    }

    function switchTab(tab) {
      activeTab = tab;
      document.querySelectorAll('.nav-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === tab);
      });
      settingsBtn.classList.toggle('active', tab === 'settings');
      renderMain();
    }

    function renderMain() {
      if (activeTab === 'grid') {
        if (!brushHost) {
          mainContent.innerHTML = '';
          brushHost = document.createElement('div');
          gridHost = document.createElement('div');
          mainContent.appendChild(brushHost);
          mainContent.appendChild(gridHost);
          brushBar = global.WorkOSBrushBar.createBrushBar(brushHost, store);
          gridView = global.WorkOSGridView.createGridView(gridHost, store, sidePeek);
        }
        brushBar.render();
        gridView.render();
        return;
      }

      brushHost = null;
      gridHost = null;
      brushBar = null;
      gridView = null;

      if (activeTab === 'tasks') {
        tasksView = global.WorkOSTasksView.createTasksView(mainContent, store);
        tasksView.render();
        return;
      }
      tasksView = null;

      if (activeTab === 'settings') {
        const curFonts = store.getState().settings.fonts || { headingId: 'amiri', uiId: 'readex', monoId: 'jetbrains' };
        mainContent.innerHTML =
          '<section class="paper-card">' +
          '<h2 class="card-title">الإعدادات والخطوط</h2>' +
          '<p class="muted card-subtitle">ستكتمل إدارة الأنواع والملصقات والاستيراد/التصدير في المرحلة 5.</p>' +
          '<div class="divider-hair"></div>' +
          '<div class="font-picker-grid">' +
          '<div><label class="section-label" for="hPick">خط العناوين</label><select class="select-bare" id="hPick"></select></div>' +
          '<div><label class="section-label" for="uPick">خط الواجهة والجداول</label><select class="select-bare" id="uPick"></select></div>' +
          '<div><label class="section-label" for="mPick">خط الأرقام والوقت</label><select class="select-bare" id="mPick"></select></div>' +
          '</div></section>';

        const h = mainContent.querySelector('#hPick');
        const u = mainContent.querySelector('#uPick');
        const m = mainContent.querySelector('#mPick');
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
        return;
      }

      const placeholders = {
        tasks: ['المهام اليومية والمؤقّت', 'تُبنى هذه الصفحة بالكامل في المرحلة 4 مع لوحة اليوم الفنية.'],
        analytics: ['التقدم والخريطة الشهرية (1:1)', 'تُبنى القراءة الطويلة والتفصيل الهرمي في المرحلة 5.'],
        archive: ['الأرشيف', 'ستظهر هنا الأنشطة المنتهية التي نقلتها يدوياً، في المرحلة 5.']
      };
      const pair = placeholders[activeTab] || ['WorkOS', ''];
      mainContent.innerHTML = '<section class="paper-card empty-state"><div class="font-heading" style="font-size:1.25rem;">' + pair[0] + '</div><div class="muted">' + pair[1] + '</div></section>';
    }

    initChrome();
    sidebar.render();
    renderMain();

    store.subscribe((_s, _sess, reason) => {
      if (reason && reason.startsWith('today:')) {
        if (sidebar.renderToday) sidebar.renderToday();
        return;
      }
      sidebar.render();
      if (activeTab === 'grid') {
        if (brushBar) brushBar.render();
        if (gridView) gridView.render();
      } else if (activeTab === 'tasks' && tasksView) {
        tasksView.render();
      }
    });

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js?v=2.0.4-phase4').then((reg) => {
        if (reg && reg.update) reg.update();
      }).catch(() => {});
    }
  } catch (err) {
    showFatalNotice([], err && err.message ? String(err.message) : String(err));
  }
})(typeof window !== 'undefined' ? window : globalThis);
