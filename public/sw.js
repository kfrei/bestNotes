/**
 * ExplainBoards Offline-First Service Worker (Web + iPadOS WKAppBoundDomains)
 * - Navigations (`index.html`, `/?tv=1&nativeHdmi=1`): Network-First (2.2s timeout) -> Cache fallback.
 *   Online users always receive fresh deploys immediately; offline/airplane-mode users boot instantaneously.
 * - Hashed Vite bundles (`/assets/*`) & local fonts (`/fonts/*`): Cache-First with on-demand population.
 * - Cross-origin traffic (Firestore, Google OAuth, Gemini Cloud Functions, Drive): 100% bypassed.
 */

const SHELL_CACHE = 'explainboards-shell-v1';
const RUNTIME_CACHE = 'explainboards-runtime-v1';
const VALID_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE]);

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/fonts/ExplainBoardsPen.otf',
  '/fonts/ExplainBoardsPenBold.otf',
  '/explainboards-icon.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: 'reload' })
            .then((res) => (res && res.ok ? cache.put(url, res) : undefined))
            .catch(() => undefined)
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.map((k) => (!VALID_CACHES.has(k) ? caches.delete(k) : Promise.resolve())))
      )
      .then(() => self.clients.claim())
  );
});

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('sw-timeout')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function isCacheableStaticPath(pathname) {
  return (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/fonts/') ||
    pathname.startsWith('/vectors_stem/') ||
    pathname.startsWith('/mind_maps/') ||
    pathname.startsWith('/sketches/') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.webp') ||
    pathname.endsWith('.otf') ||
    pathname.endsWith('.woff2') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.mjs')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Strictly same-origin only; never touch Firestore, Google OAuth, Cloud Functions, or external CDNs
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/auth/')) return;
  if (url.pathname === '/sw.js' || url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return;
  if (url.pathname.endsWith('.mp4')) return;

  // 1. HTML Navigations (main app + native HDMI receiver `/?tv=1&hdmi=1&nativeHdmi=1`):
  //    Network-First with fast 2.2s timeout so online gets latest deploy and offline opens instantly.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(req, 2200)
        .then((res) => {
          if (res && res.ok && (url.pathname === '/' || url.pathname === '/index.html')) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => {
              cache.put('/index.html', copy).catch(() => {});
            });
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            new Response('Offline — ανοίξτε την εφαρμογή μία φορά με Wi-Fi.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // 2. Hashed JS/CSS assets, fonts, vector stencils & local icons: Cache-First
  if (isCacheableStaticPath(url.pathname)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && res.ok && res.type === 'basic') {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          const shellCached = await caches.match(req);
          if (shellCached) return shellCached;
          return new Response('', { status: 504 });
        }
      })
    );
  }
});
