/**
 * WorkOS v2.0 — Minimal Monochrome Pixel Icons
 * Crisp 24x24 pixel-grid SVG paths. Inherits currentColor.
 */
(function (global) {
  const PATHS = {
    grid: '<path d="M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h7v7h-7v-7zm2 2v3h3v-3h-3z"/>',
    tasks: '<path d="M4 5h2v2H4V5zm4 0h12v2H8V5zM4 11h2v2H4v-2zm4 0h12v2H8v-2zM4 17h2v2H4v-2zm4 0h12v2H8v-2z"/>',
    chart: '<path d="M3 3h2v16h16v2H3V3zm4 10h2v4H7v-4zm4-6h2v10h-2V7zm4 4h2v6h-2v-6z"/>',
    archive: '<path d="M3 4h18v4h-1v12H4V8H3V4zm2 2v1h14V6H5zm1 3v9h12V9H6zm4 2h4v2h-4v-2z"/>',
    settings: '<path d="M10 2h4v3h2v1h3v4h-1v4h1v4h-3v1h-2v3h-4v-3H8v-1H5v-4h1v-4H5V6h3V5h2V2zm0 8v4h4v-4h-4z"/>',
    sidebar: '<path d="M3 4h18v16H3V4zm2 2v12h9V6H5zm11 0v12h3V6h-3z"/>',
    sun: '<path d="M11 2h2v3h-2V2zm0 17h2v3h-2v-3zM2 11h3v2H2v-2zm17 0h3v2h-3v-2zM5 5h2v2H5V5zm12 12h2v2h-2v-2zm0-12h2v2h-2V5zM5 17h2v2H5v-2zm4-9h6v6H9V8zm2 2v2h2v-2h-2z"/>',
    moon: '<path d="M10 3h4v2h-2v2h-2v4h2v2h2v2h4v-2h2v4h-2v2h-6v-2H8v-2H6v-6h2V7h2V3z"/>',
    plus: '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7V4z"/>',
    prev: '<path d="M14 5h2v2h-2v2h-2v2h-2v2h2v2h2v2h2v2h-2v-2h-2v-2H8v-2H6v-2h2V9h2V7h2V5h2z"/>',
    next: '<path d="M8 5h2v2h2v2h2v2h2v2h-2v2h-2v2h-2v2H8v-2h2v-2h2v-2h2v-2h-2V9h-2V7H8V5z"/>',
    pen: '<path d="M16 3h2v2h2v2h-2v2h-2v2h-2v2h-2v2h-2v2H8v2H4v-4h2v-2h2v-2h2v-2h2V9h2V7h2V3zm-9 13H6v2h2v-2H7z"/>',
    eraser: '<path d="M11 4h4v2h2v2h2v2h-2v2h-2v2h-2v2h-2v2H5v-2H3v-4h2v-2h2V8h2V6h2V4zm1 3h-2v2H8v2H6v3h2v2h2v-2h2v-2h2V9h-2V7z"/>',
    note: '<path d="M4 3h16v14h-4v4H4V3zm2 2v14h8v-4h4V5H6zm2 3h8v2H8V8zm0 4h6v2H8v-2z"/>',
    sticker: '<path d="M4 4h16v10h-2v2h-2v2h-2v2H4V4zm2 2v12h6v-6h6V6H6zm8 8v3h1v-1h1v-1h1v-1h-3z"/>',
    close: '<path d="M5 5h2v2h2v2h6V7h2V5h2v2h-2v2h-2v6h2v2h2v2h-2v-2h-2v-2H9v2H7v2H5v-2h2v-2h2V9H7V7H5V5z"/>',
    clock: '<path d="M6 3h12v2h2v2h2v10h-2v2h-2v2H6v-2H4v-2H2V7h2V5h2V3zm0 2v2H4v10h2v2h12v-2h2V7h-2V5H6zm5 2h2v5h4v2h-6V7z"/>',
    folder: '<path d="M2 5h8v2h12v12H2V5zm2 2v10h16V9H8V7H4z"/>',
    check: '<path d="M18 6h2v2h-2v2h-2v2h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2h2v2h2v2h2v-2h2v-2h2v-2h2V8h2V6z"/>'
  };

  function icon(name, cls = '') {
    const body = PATHS[name] || PATHS.grid;
    return `<svg class="pixel-icon ${cls}" viewBox="0 0 24 24" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
  }

  global.WorkOSIcons = { PATHS, icon };
})(typeof window !== 'undefined' ? window : globalThis);
