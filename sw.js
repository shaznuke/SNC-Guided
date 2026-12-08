/**
 * Service Worker for Block Three SNC PWA
 * - Network-first for HTML navigation so GitHub Pages updates appear immediately
 * - Cache-first / stale-while-revalidate for icons & pinned CDN scripts for offline gym use
 */

const CACHE_NAME = 'block-three-snc-v1';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon.svg'
];

const CDN_ASSETS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await Promise.allSettled(
      CDN_ASSETS.map(async (url) => {
        try {
          const res = await fetch(url).catch(() => fetch(new Request(url, { mode: 'no-cors' })));
          if (res && (res.ok || res.type === 'opaque')) {
            await cache.put(url, res);
          }
        } catch (e) {
          // Best-effort CDN precache; cached on first runtime load if unavailable during install
        }
      })
    );
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && !key.startsWith('snc-workout-v2-')) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Never intercept archived v2 subpath
  if (url.origin === self.location.origin && url.pathname.includes('/v2/')) {
    return;
  }

  // Network-first for HTML navigation so future updates never go stale
  const isNav = event.request.mode === 'navigate' ||
    (url.origin === self.location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')));

  if (isNav) {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(event.request, { cache: 'no-cache' });
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', fresh.clone());
          cache.put(event.request, fresh.clone());
        }
        return fresh;
      } catch (err) {
        return (await caches.match(event.request)) ||
          (await caches.match('./index.html')) ||
          (await caches.match('./'));
      }
    })());
    return;
  }

  // Same-origin static assets (manifest, PNG/SVG icons): stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cached = await caches.match(event.request);
      const networkPromise = fetch(event.request).then(async (res) => {
        if (res && res.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, res.clone());
        }
        return res;
      }).catch(() => cached);
      return cached || networkPromise;
    })());
    return;
  }

  // Pinned CDN assets: cache-first with network fallback
  if (CDN_ASSETS.includes(event.request.url)) {
    event.respondWith((async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      const res = await fetch(event.request);
      if (res && (res.ok || res.type === 'opaque')) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, res.clone());
      }
      return res;
    })());
  }
});
