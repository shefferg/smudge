// Smudge service worker: network first, cache as fallback, so the app opens offline
// and a new version shows up as soon as there is a connection.
const CACHE = 'smudge-v11';
const CORE = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/store.js', 'js/ui.js', 'js/assets.js', 'js/textures.js', 'js/toolart.js', 'js/stickers.js',
  'js/engine.js', 'js/studio.js', 'js/planner.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
