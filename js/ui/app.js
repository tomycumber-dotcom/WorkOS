/**
 * WorkOS v3.0 — Application Orchestrator (Warm Paper & Sage Edition)
 */
(function (global) {
  function showFatalNotice(missingList, errText) {
    const host = document.getElementById('mainContent') || document.body;
    const listHtml = missingList.length
      ? '<ul style="margin:8px 0; padding-inline-start:18px; line-height:1.8;">' + missingList.map((m) => '<li><code>' + m + '</code></li>').join('') + '</ul>'
      : '';
    const errHtml = errText ? '<pre style="white-space:pre-wrap; font-size:12px; opacity:0.85;">' + errText + '</pre>' : '';
    host.innerHTML =
      '<div class="paper-card" style="max-width:620px; margin:20px auto; border-color:var(--accent-terracotta);">' +
      '<h2 class="card-title">تعذّر تشغيل أحد الملفات المطلوبة</h2>' +
      '<p class="card-subtitle">تأكد من رفع الملفات التالية في مساراتها الصحيحة داخل GitHub ثم أعد تحميل الصفحة:</p>' +
      listHtml + errHtml +
      '</div>';
  }

  const REQUIRED = [
    ['WorkOSIcons', 'js/core/icons-vector.js'],
    ['WorkOSFonts', 'js/core/font-library.js'],
    ['WorkOSSchema', 'js/core/schema.js'],
    ['WorkOSStore', 'js/storage/store.js'],
    ['WorkOSPointer', 'js/domain/input-pointer.js'],
    ['WorkOSAnalytics', 'js/domain/analytics.js'],
    ['WorkOSSidePeek', 'js/ui/side-peek.js'],
    ['WorkOSBrushBar', 'js/ui/brush-bar.js'],
    ['WorkOSTodayPanel', 'js/ui/today-panel.js'],
    ['WorkOSSidebar', 'js/ui/sidebar.js'],
    ['WorkOSGridView', 'js/ui/grid-view.js'],
    ['WorkOSTasksView', 'js/ui/tasks-view.js'],
    ['WorkOSAnalyticsView', 'js/ui/analytics-view.js'],
    ['WorkOSArchiveView', 'js/ui/archive-view.js'],
    ['WorkOSStickers', 'js/ui/stickers-layer.js'],
    ['WorkOSSettingsView', 'js/ui/settings-view.js']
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
    const stickersEl = document.getElementById('stickersOverlay');
    const themeBtn = document.getElementById('themeToggle');
    const settingsBtn = document.getElementById('settingsBtn');
    const sidebarBtn = document.getElementById('toggleSidebar');
    const themeMeta = document.querySelector('meta[name="theme-color"]');

    const sidePeek = global.WorkOSSidePeek.createSidePeek(sidePeekEl, store);
    const sidebar = global.WorkOSSidebar.createSidebar(sidebarBody, store, sidePeek);
    const stickersLayer = global.WorkOSStickers.createStickersLayer(stickersEl, store);

    let brushHost = null;
    let gridHost = null;
    let brushBar = null;
    let gridView = null;
    let tasksView = null;
    let analyticsView = null;
    let archiveView = null;
    let settingsView = null;

    function applyTheme(t) {
      document.documentElement.setAttribute('data-theme', t);
      themeBtn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon', 'sm');
      if (themeMeta) {
        themeMeta.setAttribute('content', t === 'dark' ? '#0C0D11' : '#F3EFE6');
      }
    }

    function initChrome() {
      sidebarBtn.innerHTML = icon('sidebar', 'sm');
      settingsBtn.innerHTML = icon('settings', 'sm');

      const tabMeta = {
        grid: { label: 'الجدول', icon: 'grid' },
        tasks: { label: 'المهام', icon: 'tasks' },
        analytics: { label: 'التقدم', icon: 'chart' },
        archive: { label: 'الأرشيف', icon: 'archive' }
      };

      document.querySelectorAll('.nav-tab').forEach((btn) => {
        const meta = tabMeta[btn.dataset.tab];
        if (!meta) return;
        btn.innerHTML = icon(meta.icon, 'sm') + '<span class="tab-label">' + meta.label + '</span>';
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      });

      const sidebarEl = document.getElementById('sidebar');
      function applySidebarState(collapsed) {
        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 640;
        shell.classList.toggle('sidebar-collapsed', collapsed);
        shell.setAttribute('data-sidebar', collapsed ? 'collapsed' : 'open');
        sidebarBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        if (sidebarEl && !isMobile) {
          sidebarEl.style.width = collapsed ? '84px' : '272px';
          sidebarEl.style.flexBasis = collapsed ? '84px' : '272px';
          sidebarEl.style.minWidth = collapsed ? '84px' : '272px';
          sidebarEl.style.maxWidth = collapsed ? '84px' : '272px';
        } else if (sidebarEl) {
          sidebarEl.style.width = '';
          sidebarEl.style.flexBasis = '';
          sidebarEl.style.minWidth = '';
          sidebarEl.style.maxWidth = '';
        }
        const topCardEl = shell.querySelector('.sidebar-top-card');
        if (topCardEl && !isMobile) {
          topCardEl.style.height = collapsed ? '56px' : '244px';
        } else if (topCardEl) {
          topCardEl.style.height = '';
        }
      }

      global.WorkOSToggleSidebar = (force) => {
        const next = typeof force === 'boolean' ? force : !shell.classList.contains('sidebar-collapsed');
        applySidebarState(next);
        try { localStorage.setItem('workos-sidebar-collapsed', next ? '1' : '0'); } catch (_) {}
      };

      try {
        if (localStorage.getItem('workos-sidebar-collapsed') === '1') {
          applySidebarState(true);
        } else {
          applySidebarState(false);
        }
      } catch (_) {
        applySidebarState(false);
      }

      sidebarBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        global.WorkOSToggleSidebar();
      });

      document.addEventListener('click', (e) => {
        const expandEl = e.target && e.target.closest ? e.target.closest('[data-rail-expand]') : null;
        if (expandEl) {
          e.preventDefault();
          global.WorkOSToggleSidebar(false);
        }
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

      brushHost = null; gridHost = null; brushBar = null; gridView = null;
      tasksView = null; analyticsView = null; archiveView = null; settingsView = null;

      if (activeTab === 'tasks') {
        tasksView = global.WorkOSTasksView.createTasksView(mainContent, store);
        tasksView.render();
      } else if (activeTab === 'analytics') {
        analyticsView = global.WorkOSAnalyticsView.createAnalyticsView(mainContent, store);
        analyticsView.render();
      } else if (activeTab === 'archive') {
        archiveView = global.WorkOSArchiveView.createArchiveView(mainContent, store);
        archiveView.render();
      } else if (activeTab === 'settings') {
        settingsView = global.WorkOSSettingsView.createSettingsView(mainContent, store, stickersLayer);
        settingsView.render();
      }
    }

    initChrome();
    sidebar.render();
    stickersLayer.render();
    renderMain();

    store.subscribe((_s, _sess, reason) => {
      if (reason && reason.startsWith('today:')) {
        if (sidebar.renderToday) sidebar.renderToday();
        return;
      }
      if (reason && reason.startsWith('sticker:')) {
        if (reason !== 'sticker:move') stickersLayer.render();
        if (activeTab === 'settings' && settingsView) settingsView.render();
        return;
      }
      sidebar.render();
      if (activeTab === 'grid') {
        if (brushBar) brushBar.render();
        if (gridView) gridView.render();
      } else if (activeTab === 'tasks' && tasksView) {
        tasksView.render();
      } else if (activeTab === 'analytics' && analyticsView) {
        analyticsView.render();
      } else if (activeTab === 'archive' && archiveView) {
        archiveView.render();
      } else if (activeTab === 'settings' && settingsView) {
        settingsView.render();
      }
    });

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js?v=3.3.0').then((reg) => {
        if (reg && reg.update) reg.update();
      }).catch(() => {});
    }
  } catch (err) {
    showFatalNotice([], err && err.message ? String(err.message) : String(err));
  }
})(typeof window !== 'undefined' ? window : globalThis);
