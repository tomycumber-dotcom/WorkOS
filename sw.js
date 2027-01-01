const CACHE_NAME = 'workos-v3.4.0-warm-paper-redesign';
const CORE_ASSETS = [
  './index.html',
  './manifest.json',
  './css/tokens-colors.css',
  './css/tokens-typography.css',
  './css/layout.css',
  './css/components.css',
  './css/grid-hobonichi.css',
  './css/today-tasks.css',
  './css/heatmap.css',
  './css/stickers.css',
  './css/print.css',
  './css/redesign.css',
  './js/core/font-library.js',
  './js/core/icons-vector.js',
  './js/core/schema.js',
  './js/storage/store.js',
  './js/storage/media-db.js',
  './js/storage/migrate-v24.js',
  './js/domain/input-pointer.js',
  './js/domain/analytics.js',
  './js/ui/side-peek.js',
  './js/ui/brush-bar.js',
  './js/ui/today-panel.js',
  './js/ui/sidebar.js',
  './js/ui/grid-view.js',
  './js/ui/tasks-view.js',
  './js/ui/analytics-view.js',
  './js/ui/archive-view.js',
  './js/ui/stickers-layer.js',
  './js/ui/settings-view.js',
  './js/ui/app.js',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }).then((c) => c || caches.match('./index.html')))
  );
});
