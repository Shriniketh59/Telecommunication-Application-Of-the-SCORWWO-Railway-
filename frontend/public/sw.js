/* Offline support for the public directory. Admin pages and private APIs are never cached. */
const VERSION = 'rly-v1';
const SHELL = ['/', '/directory', '/saved', '/offline.html', '/manifest.webmanifest', '/icons/icon-192.png'];
const CACHEABLE_API = ['/api/directory?', '/api/stats', '/api/notices', '/api/outages'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function networkFirst(req, fallback) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (fallback ? cache.match(fallback) : Response.error());
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin') || url.pathname.startsWith('/api/auth') || url.pathname.startsWith('/api/track')) return;

  if (url.pathname.startsWith('/api/')) {
    if (CACHEABLE_API.some((p) => (url.pathname + (url.search || '?')).startsWith(p))) e.respondWith(networkFirst(req));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/')) {
    e.respondWith(caches.match(req).then((hit) => hit || networkFirst(req)));
    return;
  }
  if (req.mode === 'navigate') e.respondWith(networkFirst(req, '/offline.html'));
});
