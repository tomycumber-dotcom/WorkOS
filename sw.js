/* WorkOS v1.0 — Offline-First Service Worker */
const CACHE_NAME = 'workos-v1.1.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './css/tokens.css',
  './css/layout.css',
  './css/components.css',
  './css/table.css',
  './js/core/schema.js',
  './js/core/time.js',
  './js/storage/db.js',
  './js/storage/migrate-v24.js',
  './js/domain/engine.js',
  './js/ui/today.js',
  './js/ui/activities.js',
  './js/ui/analytics.js',
  './js/ui/settings.js',
  './js/ui/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
