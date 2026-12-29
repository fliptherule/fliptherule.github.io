const CACHE = 'flip-the-rule-duel4';
const ASSETS = ['./', './index.html', './game2.html', './game5.html', './game6.html', './manifest.webmanifest', './icon2-192.png', './icon2-512.png', './icon2-180.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) =>
                cache.addAll(
                    ASSETS.map((asset) => new Request(new URL(asset, self.location.href), { cache: 'reload' }))
                )
            )
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    let url;
    try {
        url = new URL(request.url);
    } catch (e) {
        return;
    }
    // Cross-origin (the duel store, the analytics counter) goes straight to the network.
    if (url.origin !== self.location.origin) return;
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request, { cache: 'no-store' })
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
                    return response;
                })
                .catch(() =>
                    caches
                        .match(request)
                        .then((hit) => hit || caches.match('./game2.html'))
                        .then((hit) => hit || caches.match('./index.html'))
                )
        );
        return;
    }
    event.respondWith(
        caches.match(request, { ignoreSearch: true }).then((hit) => {
            if (hit) return hit;
            return fetch(request)
                .then((response) => {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(request, copy));
                    return response;
                })
                .catch(() => caches.match('./index.html'));
        })
    );
});
