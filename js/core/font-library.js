/**
 * WorkOS v2.0 — Font Library & Dynamic Loader
 * Independent pickers for Headings, UI/Tables, and Numeric Mono.
 */
(function (global) {
  const HEADING_FONTS = [
    { id: 'amiri', name: 'Amiri (دفتري كلاسيكي)', family: "'Amiri', Georgia, serif", google: 'Amiri:wght@400;700' },
    { id: 'readex', name: 'Readex Pro (هندسي واضح)', family: "'Readex Pro', system-ui, sans-serif", google: 'Readex+Pro:wght@400;500;600;700' },
    { id: 'ibm-arabic', name: 'IBM Plex Sans Arabic', family: "'IBM Plex Sans Arabic', system-ui, sans-serif", google: 'IBM+Plex+Sans+Arabic:wght@400;500;600;700' },
    { id: 'aref-ruqaa', name: 'Aref Ruqaa (رقعة فنية)', family: "'Aref Ruqaa', serif", google: 'Aref+Ruqaa:wght@400;700' },
    { id: 'reem-kufi', name: 'Reem Kufi (كوفي أنيق)', family: "'Reem Kufi', sans-serif", google: 'Reem+Kufi:wght@400;600;700' },
    { id: 'noto-naskh', name: 'Noto Naskh Arabic (نسخ هادئ)', family: "'Noto Naskh Arabic', serif", google: 'Noto+Naskh+Arabic:wght@400;600;700' },
    { id: 'cairo', name: 'Cairo (عصري متوازن)', family: "'Cairo', sans-serif", google: 'Cairo:wght@400;600;700' },
    { id: 'tajawal', name: 'Tajawal (خفيف وبسيط)', family: "'Tajawal', sans-serif", google: 'Tajawal:wght@400;500;700' },
    { id: 'alexandria', name: 'Alexandria (تحريري حديث)', family: "'Alexandria', sans-serif", google: 'Alexandria:wght@400;600' },
    { id: 'system-serif', name: 'خط النظام (بدون تحميل)', family: 'Georgia, serif', google: null }
  ];

  const UI_FONTS = [
    { id: 'readex', name: 'Readex Pro (موصى به للجداول)', family: "'Readex Pro', system-ui, sans-serif", google: 'Readex+Pro:wght@400;500;600;700' },
    { id: 'ibm-arabic', name: 'IBM Plex Sans Arabic', family: "'IBM Plex Sans Arabic', system-ui, sans-serif", google: 'IBM+Plex+Sans+Arabic:wght@400;500;600;700' },
    { id: 'tajawal', name: 'Tajawal', family: "'Tajawal', system-ui, sans-serif", google: 'Tajawal:wght@400;500;700' },
    { id: 'cairo', name: 'Cairo', family: "'Cairo', system-ui, sans-serif", google: 'Cairo:wght@400;500;600;700' },
    { id: 'noto-sans', name: 'Noto Sans Arabic', family: "'Noto Sans Arabic', system-ui, sans-serif", google: 'Noto+Sans+Arabic:wght@400;500;600' },
    { id: 'alexandria', name: 'Alexandria', family: "'Alexandria', system-ui, sans-serif", google: 'Alexandria:wght@400;500;600' },
    { id: 'system-ui', name: 'خط النظام (فوري وبدون إنترنت)', family: 'system-ui, -apple-system, sans-serif', google: null }
  ];

  const MONO_FONTS = [
    { id: 'jetbrains', name: 'JetBrains Mono', family: "'JetBrains Mono', ui-monospace, monospace", google: 'JetBrains+Mono:wght@400;500' },
    { id: 'ibm-mono', name: 'IBM Plex Mono', family: "'IBM Plex Mono', ui-monospace, monospace", google: 'IBM+Plex+Mono:wght@400;500' },
    { id: 'ui-mono', name: 'أرقام الخط الحالي', family: 'var(--font-ui)', google: null }
  ];

  const loadedFamilies = new Set();

  function loadGoogleFont(spec) {
    if (!spec || loadedFamilies.has(spec) || typeof document === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    loadedFamilies.add(spec);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + spec + '&display=swap';
    document.head.appendChild(link);
  }

  function applyTypography({ headingId = 'amiri', uiId = 'readex', monoId = 'jetbrains' } = {}) {
    if (typeof document === 'undefined') return;
    const h = HEADING_FONTS.find((f) => f.id === headingId) || HEADING_FONTS[0];
    const u = UI_FONTS.find((f) => f.id === uiId) || UI_FONTS[0];
    const m = MONO_FONTS.find((f) => f.id === monoId) || MONO_FONTS[0];

    document.documentElement.style.setProperty('--font-heading', h.family);
    document.documentElement.style.setProperty('--font-ui', u.family);
    document.documentElement.style.setProperty('--font-mono', m.family);

    loadGoogleFont(h.google);
    loadGoogleFont(u.google);
    loadGoogleFont(m.google);
  }

  global.WorkOSFonts = {
    HEADING_FONTS,
    UI_FONTS,
    MONO_FONTS,
    applyTypography
  };
})(typeof window !== 'undefined' ? window : globalThis);
