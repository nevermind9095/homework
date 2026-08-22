/* 交件收發室 — 離線快取
   ------------------------------------------------------------------
   改版流程：把 CACHE 的版本字串改掉（跟 index.html 裡的 APP_VERSION 對齊），
   舊快取會在下次啟動時自動清除，使用者重新整理一次就會拿到新版。
   ------------------------------------------------------------------
   策略：
   - HTML（開啟網頁本身）走「網路優先」：有網路一定拿最新版，
     沒網路才退回快取。避免舊版被卡在快取裡出不來。
   - 圖示、manifest 走「快取優先」：這些幾乎不變，開得快。
*/
const CACHE = 'hwdesk-2026.08.22-c';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isHTML(request) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // --- HTML：網路優先 ---
  if (isHTML(req)) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  // --- 其他靜態檔：快取優先，背景更新 ---
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
