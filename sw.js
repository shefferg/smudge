// Smudge service worker: network first, cache as fallback, so the app opens offline
// and a new version shows up as soon as there is a connection.
const CACHE = 'smudge-v30';
const CORE = ['./', 'index.html', 'css/fonts.css', 'css/app.css', 'js/app.js', 'js/store.js', 'js/ui.js', 'js/assets.js', 'js/textures.js', 'js/toolart.js', 'js/stickers.js',
  'js/engine.js', 'js/studio.js', 'js/planner.js', 'js/calendar.js', 'js/native.js', 'js/i18n.js', 'js/lang-en.js', 'js/guide.js', 'js/workshops.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.headers.has('range') || /\.(mp4|apk)(\?|$)/.test(e.request.url)) return; // films and the Android file go straight to the network
  e.respondWith(
    // always ask the server, never the browser's own cache: otherwise files from two versions can mix
    fetch(e.request, e.request.url.startsWith(self.location.origin) ? { cache: 'no-cache' } : undefined).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
