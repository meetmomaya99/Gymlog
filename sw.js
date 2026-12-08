// Gym Log Service Worker
// Caches the app shell so it loads instantly and works fully offline.
// Update CACHE_VERSION whenever you deploy a new version of the app —
// this forces users to get the latest files.

const CACHE_VERSION = 'gymlog-v1';

const CORE_FILES = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// Google Fonts are the only outside files the app uses; cache them too.
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// ── Install ────────────────────────────────────────────────────────
// Pre-cache the core files so the app is available offline immediately.
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function(cache) {
      return cache.addAll(CORE_FILES);
    }).then(function() {
      // Skip waiting so the new SW activates immediately
      return self.skipWaiting();
    })
  );
});

// ── Activate ───────────────────────────────────────────────────────
// Delete any old caches from previous versions.
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames
          .filter(function(name) { return name !== CACHE_VERSION; })
          .map(function(name) { return caches.delete(name); })
      );
    }).then(function() {
      // Take control of all open pages immediately
      return self.clients.claim();
    })
  );
});

// ── Fetch ──────────────────────────────────────────────────────────
// Strategy: stale-while-revalidate. Serve from cache right away, then
// refresh the cached copy from the network in the background.
self.addEventListener('fetch', function(event) {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && FONT_HOSTS.indexOf(url.hostname) === -1) return;

  // Page loads (including ?page= shortcuts) all use the cached app shell
  const key = event.request.mode === 'navigate' ? '/' : event.request;

  event.respondWith(
    caches.open(CACHE_VERSION).then(function(cache) {
      return cache.match(key).then(function(cachedResponse) {
        const fetchPromise = fetch(event.request).then(function(networkResponse) {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            cache.put(key, networkResponse.clone());
          }
          return networkResponse;
        }).catch(function() {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return new Response(
              '<h1>You are offline</h1><p>Open Gym Log while connected once to enable offline access.</p>',
              { headers: { 'Content-Type': 'text/html' } }
            );
          }
          return Response.error();
        });
        return cachedResponse || fetchPromise;
      });
    })
  );
});
