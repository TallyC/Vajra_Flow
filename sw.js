"use strict";
// 離線用：主要頁面與資料先存在手機；有網路時一律取最新版。
// 念誦音檔與字型不存，離線時不能念誦，字體改用手機內建字體。
const CACHE = "vajra-flow-v1";
const CORE = [
  "./",
  "./index.html",
  "./長期記憶金剛經.html",
  "./金剛經背誦升級.html",
  "./cards.json",
  "./manifest.json",
  "./vendor/qrcode.js",
  "./favicon.svg",
  "./logo.svg",
  "./apple-touch-icon.png"
];

self.addEventListener("install", event => {
  // 逐檔存，一個檔失敗不影響其他檔；略過瀏覽器的暫存，拿伺服器上的最新版。
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(CORE.map(path => {
    const url = new URL(path, self.location);
    return fetch(url, { cache: "reload" })
      .then(res => res.ok ? cache.put(url.origin + url.pathname, res) : null)
      .catch(() => {});
  }))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("vajra-flow-") && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.includes("/audio/")) return;

  const key = url.origin + url.pathname;
  const stored = () => caches.match(key, { cacheName: CACHE })
    .then(hit => hit || (request.mode === "navigate" ? caches.match(location.origin + new URL("./", location).pathname, { cacheName: CACHE }) : undefined));
  const network = fetch(request).then(res => {
    if (res && res.status === 200 && res.type === "basic") {
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(key, copy)).catch(() => {}));
    }
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const offline = () => stored().then(hit => hit || Response.error());
  if (request.mode !== "navigate") {
    event.respondWith(network.catch(offline));
    return;
  }
  // 開頁時網路 3 秒沒回應，先用存在手機的頁面。
  event.respondWith(stored().then(hit => {
    if (!hit) return network.catch(offline);
    const timer = new Promise(resolve => setTimeout(() => resolve(hit), 3000));
    return Promise.race([network.catch(() => hit), timer]);
  }));
});
