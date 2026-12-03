// Minimal Service Worker so Chrome/Edge enables native Desktop App (PWA) installation
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Network-first pass-through for live streaming & APIs
  event.respondWith(fetch(event.request));
});
