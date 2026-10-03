const CACHE = "estate-public-v1";
const PUBLIC_ASSETS = ["/offline.html", "/icons/app-192.png", "/icons/app-512.png", "/icons/apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PUBLIC_ASSETS)));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("estate-public-") && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Never store customer records, API responses, or rendered workspace pages.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      return await caches.match("/offline.html") || new Response("暂时无法连接，请恢复网络后重试。", { status: 503 });
    }));
  } else if (PUBLIC_ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then(cached => cached || fetch(request)));
  }
});
