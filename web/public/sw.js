const CACHE = "vsandbox-static-v3";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const indexUrl = new URL("./index.html", self.registration.scope);
    const response = await fetch(indexUrl);
    if (!response.ok) throw new Error("No se pudo preparar el modo offline");
    const html = await response.clone().text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => new URL(match[1], indexUrl).href)
      .filter((url) => new URL(url).origin === self.location.origin);
    await cache.put(indexUrl, response);
    await cache.addAll([new URL("./", self.registration.scope).href, ...new Set(assets)]);
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const apiPath = new URL("./api/", self.registration.scope).pathname;
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith(apiPath)) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") return (await caches.match("./index.html")) || Response.error();
        return Response.error();
      }),
  );
});
