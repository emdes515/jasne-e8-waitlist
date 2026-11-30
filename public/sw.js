const CACHE_PREFIX = 'jasne-e8-static-';
const STATIC_CACHE = `${CACHE_PREFIX}v3`;
const STATIC_DESTINATIONS = new Set(['font', 'image', 'script', 'style']);

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== STATIC_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      /^\/(?:api|__)(?:\/|$)/i.test(url.pathname) ||
      request.headers.has('Authorization') || request.headers.has('Range')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(offlinePage));
    return;
  }

  if (/^\/(?:app|waitlist\/potwierdz)(?:\/|$)/i.test(url.pathname)) return;

  if (url.pathname.startsWith('/icons/')) {
    const cache = openStaticCache();
    const refreshed = cache.then((storage) => fetchAndCache(request, storage, { cache: 'no-cache' }));
    event.waitUntil(refreshed.catch(() => {}));
    event.respondWith(cache.then(async (storage) => (await matchStaticAsset(storage, request)) ?? refreshed));
  } else if (!url.search && STATIC_DESTINATIONS.has(request.destination) &&
      url.pathname.startsWith('/_next/static/')) {
    event.respondWith(serveHashedAsset(request));
  }
});

function openStaticCache() {
  return caches.open(STATIC_CACHE).catch(() => undefined);
}

function matchStaticAsset(cache, request) {
  return cache?.match(request).catch(() => undefined);
}

async function serveHashedAsset(request) {
  const cache = await openStaticCache();
  return (await matchStaticAsset(cache, request)) ?? fetchAndCache(request, cache);
}

async function fetchAndCache(request, cache, options) {
  const response = await fetch(request, options);
  const cacheControl = response.headers.get('Cache-Control') ?? '';
  if (cache && response.status === 200 && response.type === 'basic' &&
      !response.redirected && !/\b(?:no-store|private)\b/i.test(cacheControl)) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

function offlinePage() {
  return new Response(`<!doctype html>
<html lang="pl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JASNE E8 | Brak połączenia</title>
<main>
  <h1>Brak połączenia z internetem</h1>
  <p>Sprawdź połączenie i odśwież stronę, aby wrócić do JASNE E8.</p>
</main>
</html>`, {
    status: 503,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
