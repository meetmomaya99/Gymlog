// Gym Log Service Worker
// Caches the app so it opens instantly and works fully offline.
// Bump CACHE_VERSION whenever you deploy, so old caches are cleared.

const CACHE_VERSION = 'gymlog-v10';

const CORE_FILES = [
  '/',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// Google Fonts are the only outside files the app uses; cache them too.
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// How long a page load waits for the network before using the cached copy.
const NETWORK_WAIT_MS = 3000;

// ── Install ────────────────────────────────────────────────────────
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(function(cache) { return cache.addAll(CORE_FILES); })
      .then(function() { return self.skipWaiting(); })
  );
});

// ── Activate ───────────────────────────────────────────────────────
// Delete caches from older versions, then take over open pages.
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(names) {
      return Promise.all(
        names.filter(function(n) { return n !== CACHE_VERSION; })
             .map(function(n) { return caches.delete(n); })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

function cacheable(res) {
  return res && (res.status === 200 || res.type === 'opaque') && !res.redirected;
}

// Page loads: network first, so a new version shows up on the next open.
// Falls back to the cached copy when offline or when the network is slow.
function pageLoad(request, key) {
  return caches.open(CACHE_VERSION).then(function(cache) {
    const network = fetch(request).then(function(res) {
      if (cacheable(res)) cache.put(key, res.clone());
      return res;
    });
    const slow = new Promise(function(resolve) {
      setTimeout(function() { resolve(null); }, NETWORK_WAIT_MS);
    });
    return Promise.race([network.catch(function() { return null; }), slow]).then(function(res) {
      if (res) return res;
      return cache.match(key).then(function(cached) {
        if (cached) return cached;
        return network.catch(function() {
          return new Response(
            '<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1">' +
            '<h1 style="font-family:system-ui">You are offline</h1>' +
            '<p style="font-family:system-ui">Open Gym Log once while connected to use it offline.</p>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        });
      });
    });
  });
}

// Everything else: serve from cache right away, refresh it in the background.
function fromCache(request) {
  return caches.open(CACHE_VERSION).then(function(cache) {
    return cache.match(request).then(function(cached) {
      const network = fetch(request).then(function(res) {
        if (cacheable(res)) cache.put(request, res.clone());
        return res;
      }).catch(function() {
        return cached || Response.error();
      });
      return cached || network;
    });
  });
}

self.addEventListener('fetch', function(event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && FONT_HOSTS.indexOf(url.hostname) === -1) return;

  if (request.mode === 'navigate' && sameOrigin) {
    // The app and its ?page= shortcuts share one copy; other pages
    // (like the privacy policy) keep their own.
    const isApp = url.pathname === '/' || url.pathname === '/index.html';
    event.respondWith(pageLoad(request, isApp ? '/' : url.pathname));
    return;
  }

  event.respondWith(fromCache(request));
});
