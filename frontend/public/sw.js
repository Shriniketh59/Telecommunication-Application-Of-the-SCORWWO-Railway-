/* Offline support for the public directory. Admin pages and private APIs are never cached. */
const VERSION = 'rly-v2';
const PAGES = ['/', '/directory', '/saved'];
const SHELL = [...PAGES, '/offline.html', '/manifest.webmanifest', '/icons/icon-192.png'];
const CACHEABLE_API = ['/api/directory', '/api/stats', '/api/notices/ticker', '/api/outages'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin') || url.pathname.startsWith('/api/auth') || url.pathname.startsWith('/api/track')) return;

  if (url.pathname.startsWith('/api/')) {
    if (CACHEABLE_API.includes(url.pathname)) e.respondWith(networkFirst(req));
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/')) {
    e.respondWith(caches.match(req).then((hit) => hit || networkFirst(req)));
    return;
  }
  if (req.mode !== 'navigate') return;
  // Other pages (a complaint ID can be in the address) are never stored.
  if (PAGES.includes(url.pathname)) e.respondWith(networkFirst(url.pathname));
  else e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
});
