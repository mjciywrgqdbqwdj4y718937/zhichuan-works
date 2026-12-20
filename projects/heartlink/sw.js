/* 心链 · Service Worker
   静态资源缓存优先，接口请求永不缓存。 */
const CACHE = 'xinlian-v3';
const CORE = [
  './',
  './index.html',
  './play.html',
  './app.css',
  './style.css',
  './shell.js',
  './app.js',
  './engine.js',
  './report.js',
  './net.js',
  './cine.js',
  './manifest.webmanifest',
  './brand/logo.svg',
  './brand/splash.html',
  './brand/icon-192.png',
  './brand/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);

  // 接口不缓存
  if (url.pathname.includes('/functions/')) return;
  if (req.method !== 'GET') return;
  if (url.origin !== location.origin) return;

  // 图片：缓存优先
  if (/\.(webp|png|jpg|jpeg|svg)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) =>
        hit || fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        }).catch(() => hit)
      )
    );
    return;
  }

  // 页面与脚本：网络优先，失败回缓存
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
