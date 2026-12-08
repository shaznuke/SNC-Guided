/**
 * Offline Service Worker for SNC Guided 2.0 PWA
 * Cache-busting v10 for Pre-embedded Gemini AI Vision Key
 */

const CACHE_NAME = 'snc-workout-v2-v10';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css/styles.css?v=8',
  './js/app.js?v=8',
  './js/programData.js',
  './js/progressiveEngine.js',
  './js/excelExporter.js',
  './js/nutritionEngine.js',
  './js/aiVisionEstimator.js',
  './js/whoopTracker.js',
  './js/workoutEngine.js',
  './js/coachUpdater.js',
  './js/storage.js',
  './manifest.json',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching app shell assets v10');
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key.startsWith('snc-workout-v2-') && key !== CACHE_NAME) {
            console.log('[SW] Clearing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
          }
        }).catch(() => {});
        return cachedResponse;
      }
      return fetch(event.request);
    })
  );
});
