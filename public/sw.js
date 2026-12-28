const CACHE = "przychodnie-polska-shell-dev";
const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./core.js",
  "./catalog.js",
  "./map.js",
  "./nfz.js",
  "./saved.js",
  "./leaflet.css",
  "./leaflet.js",
  "./MarkerCluster.css",
  "./leaflet.markercluster.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable.png",
];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (k) => k.startsWith("przychodnie-polska-shell-") && k !== CACHE,
            )
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data === "ACTIVATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    event.request.headers.has("X-PP-Online") ||
    url.pathname.includes("/api/")
  )
    return;
  if (url.pathname.endsWith("/clinics.json")) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(event.request);
          if (!response.ok) throw Error();
          return response;
        } catch {
          const cache = await caches.open("przychodnie-data");
          return (await cache.match(event.request)) || Response.error();
        }
      })(),
    );
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(event.request)) || fetch(event.request);
    })(),
  );
});
