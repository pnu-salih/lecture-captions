// Service worker: the page is fetched network-first (so updates arrive at once), with the cached
// copy as the offline fallback. The version comes from index.html (registered as sw.js?v=N).
const VERSION = new URL(self.location.href).searchParams.get('v') || '0';
const CACHE = 'lc-iphone-' + VERSION;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
const LAME = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    const keep = new Set([CACHE, 'lc-iphone-lib']);
    for (const k of await caches.keys()) if (k.startsWith('lc-iphone-') && !keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.url === LAME) {                       // MP3 encoder library: cache-first, so saving MP3 also works offline
    ev.respondWith(caches.open('lc-iphone-lib').then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;   // Google and everything else: straight to the network
  ev.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: 'no-store' });
      if (res.ok) c.put(req.mode === 'navigate' ? 'index.html' : req, res.clone());
      return res;
    } catch {
      return (await c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true })) ||
             (await c.match('index.html')) || Response.error();
    }
  })());
});
