// Minimal safe service worker: caches only same-origin static shell files.
// Never caches Firebase, Google Drive, Google Sheets, OAuth, or private archive API responses.
const CACHE_NAME = 'ngo-field-update-shell-v2';

const BLOCKED_HOST_PATTERNS = [
  'googleapis.com',
  'googleusercontent.com',
  'firebaseapp.com',
  'firebaseio.com',
  'gstatic.com',
  'accounts.google.com',
  'docs.google.com',
];

function shouldBypassCache(request) {
  if (request.method !== 'GET') return true;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }
  if (url.origin !== self.location.origin) return true;
  if (BLOCKED_HOST_PATTERNS.some((host) => url.hostname.endsWith(host))) return true;
  if (url.searchParams.has('share')) return true;
  return false;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache
          .addAll([
            './',
            './manifest.webmanifest',
            './icon.svg',
            './apple-touch-icon.png',
            './pwa-192x192.png',
            './pwa-512x512.png',
            './pwa-maskable-512x512.png',
          ])
          .catch(() => undefined)
      )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (shouldBypassCache(event.request)) return;

  // Network-first for HTML navigations so users always receive security updates
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Static same-origin assets (JS/CSS/fonts/images under app origin)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
