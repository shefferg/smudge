// Smudge service worker: the app is kept on the device and opens from there, with or without a connection.
const CACHE = 'smudge-v38';
const CORE = ['./', 'index.html', 'css/fonts.css', 'css/app.css', 'js/app.js', 'js/store.js', 'js/ui.js', 'js/assets.js', 'js/textures.js', 'js/toolart.js', 'js/stickers.js',
  'js/engine.js', 'js/studio.js', 'js/planner.js', 'js/calendar.js', 'js/native.js', 'js/i18n.js', 'js/lang-en.js', 'js/lang-es.js', 'js/lang-fr.js', 'js/lang-de.js', 'js/guide.js', 'js/backup.js', 'js/workshops.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.headers.has('range') || /\.(mp4|apk)(\?|$)/.test(e.request.url)) return; // films and the Android file go straight to the network
  // What was already fetched is used at once, so the app opens without waiting for the network. A new version is installed
  // whole beside the old one, straight from the server, and then takes over, so files of two versions never mix.
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const have = await c.match(e.request) || (e.request.mode === 'navigate' && await c.match('./')); if (have) return have;
    try { const res = await fetch(e.request, e.request.url.startsWith(self.location.origin) ? { cache: 'no-cache' } : undefined); if (res.ok || res.type === 'opaque') c.put(e.request, res.clone()).catch(() => {}); return res; }
    catch (err) { return (e.request.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  }));
});
