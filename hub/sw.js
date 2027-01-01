const CACHE = 'playbox-2027.01.01.162500';
const ASSETS = [
  './', './index.html',
  './app.css', './fonts.css', './app.js',
  './game-2048.js', './game-ttt.js', './game-memory.js', './game-chess.js', './game-tarneeb.js', './game-concan.js', './game-baloot.js',
  './game-quiz.js', './game-emoji.js', './game-domino.js', './bq1.js', './bq2.js', './bq3.js', './bank-emoji.js',
  './plex-400-ar.woff2', './plex-400-lt.woff2',
  './plex-600-ar.woff2', './plex-600-lt.woff2',
  './plex-700-ar.woff2', './plex-700-lt.woff2',
  './pb-192.png', './pb-512.png', './pb-180.png',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((a) => new Request(new URL(a, self.location.href), { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.indexOf('playbox-') === 0).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  const fresh = /\.(js|css|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');

  if (fresh) {
    // code and styles: network first, so updates land on the next open; cache keeps it working offline
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
