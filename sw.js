// 오프라인에서도 열리게 하고, 인터넷이 되면 항상 최신 버전을 먼저 받아옵니다.
const VERSION = '50d82a424f';
const CACHE = 'dive-orm-' + VERSION;
const CORE = ['./', './index.html', './pwa.js', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('dive-orm-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!same && !font) return;

  if (font) {
    // 글꼴: 저장본을 먼저 쓰고 뒤에서 새로 받아 둠
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  // 페이지·앱 파일: 인터넷 우선(항상 최신), 안 되면 저장본
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, copy)); }
        return r;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('./') : undefined))
  );
});
