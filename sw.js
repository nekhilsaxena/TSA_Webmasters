// Glassbox service worker: the site keeps working without Wi-Fi (for a demo laptop or a school with spotty internet).
// Install saves every file in offline.json (rebuild it with `python tools/offline.py`).
// Site files: network first, so updates show up at once online; the saved copy is used offline.
// three.js from the CDN and Google Fonts: saved copy first, since those URLs never change.
// Everything else (the field trip backend, YouTube, TensorFlow models) goes straight to the network.
const CACHE = 'glassbox-v1';
const STATIC_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = await (await fetch('offline.json', { cache: 'no-store' })).json();
    // One missing file must not stop the rest from being saved.
    await Promise.allSettled([...list.files, ...list.remote].map((url) => cache.add(new Request(url, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) e.respondWith(networkFirst(req));
  else if (STATIC_HOSTS.includes(url.hostname)) e.respondWith(cacheFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    // Pages carry their room in the query string (room.html?id=I.4), and the saved copy has none.
    const hit = await cache.match(req) || await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}
