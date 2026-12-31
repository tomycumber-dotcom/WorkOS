/**
 * WorkOS v2.0 — Phase 1 Foundation Preview Controller
 * Will be replaced by js/ui/app.js in Phase 3.
 */
(function () {
  const icon = window.WorkOSIcons.icon;
  const fonts = window.WorkOSFonts;

  document.getElementById('toggleSidebar').innerHTML = icon('sidebar');
  document.getElementById('settingsBtn').innerHTML = icon('settings');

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
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  const shell = document.getElementById('appShell');
  document.getElementById('toggleSidebar').addEventListener('click', () => {
    shell.classList.toggle('sidebar-collapsed');
  });

  const themeBtn = document.getElementById('themeToggle');
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    themeBtn.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    try { localStorage.setItem('workos-v2-theme', t); } catch (_) {}
  }

  let savedTheme = 'light';
  try { savedTheme = localStorage.getItem('workos-v2-theme') || 'light'; } catch (_) {}
  applyTheme(savedTheme);

  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  const hPick = document.getElementById('headingFontPick');
  const uPick = document.getElementById('uiFontPick');
  const mPick = document.getElementById('monoFontPick');

  fonts.HEADING_FONTS.forEach((f) => hPick.add(new Option(f.name, f.id)));
  fonts.UI_FONTS.forEach((f) => uPick.add(new Option(f.name, f.id)));
  fonts.MONO_FONTS.forEach((f) => mPick.add(new Option(f.name, f.id)));

  let savedFonts = { headingId: 'amiri', uiId: 'readex', monoId: 'jetbrains' };
  try {
    const raw = localStorage.getItem('workos-v2-fonts');
    if (raw) savedFonts = Object.assign(savedFonts, JSON.parse(raw));
  } catch (_) {}

  hPick.value = savedFonts.headingId;
  uPick.value = savedFonts.uiId;
  mPick.value = savedFonts.monoId;
  fonts.applyTypography(savedFonts);

  function updateFonts() {
    const next = { headingId: hPick.value, uiId: uPick.value, monoId: mPick.value };
    fonts.applyTypography(next);
    try { localStorage.setItem('workos-v2-fonts', JSON.stringify(next)); } catch (_) {}
  }
  hPick.addEventListener('change', updateFonts);
  uPick.addEventListener('change', updateFonts);
  mPick.addEventListener('change', updateFonts);

  const gallery = document.getElementById('iconGallery');
  Object.keys(window.WorkOSIcons.PATHS).forEach((name) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn';
    b.title = name;
    b.setAttribute('aria-label', name);
    b.innerHTML = icon(name);
    b.addEventListener('click', () => b.classList.toggle('active'));
    gallery.appendChild(b);
  });

  const clockEl = document.getElementById('liveClock');
  function tick() {
    const d = new Date();
    clockEl.textContent = d.toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' });
  }
  tick();
  setInterval(tick, 15000);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
