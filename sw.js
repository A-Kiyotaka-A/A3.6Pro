const CACHE = 'a36pro-v1';
const SHELL = [
  './', './index.html', './css/style.css',
  './js/icons.js', './js/i18n.js', './js/pool.js', './js/config.js', './js/store.js', './js/api.js',
  './js/wiki.js', './js/media.js', './js/render.js', './js/app.js',
  './assets/logo.png', './assets/icon-192.png', './assets/icon-512.png', './manifest.webmanifest',
  './vendor/marked.min.js', './vendor/purify.min.js', './vendor/highlight.min.js',
  './vendor/katex.min.js', './vendor/katex-auto-render.min.js', './vendor/katex.min.css', './vendor/github-dark.min.css'
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const sameOrigin = url.origin === self.location.origin;
  const isCdn = CDN_HOSTS.includes(url.hostname);
  if (!sameOrigin && !isCdn) return;
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const fresh = fetch(e.request).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      }).catch(() => cached);
      return cached || fresh;
    })
  );
});