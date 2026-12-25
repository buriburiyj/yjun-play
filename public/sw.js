/* Yjun Play service worker — app-shell offline cache */
const CACHE = "yjun-play-v12";
const SHELL = [
  "/",
  "/index.html",
  "/assets/styles.css",
  "/assets/i18n.js",
  "/assets/app.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/split/",
  "/split/split.css",
  "/split/split.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    // cache:"reload" bypasses the browser HTTP cache so a version bump always pulls fresh assets
    caches.open(CACHE).then((cache) => cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    const isSplit = url.pathname.startsWith("/split");
    event.respondWith(
      fetch(req).then((res) => {
        if (!isSplit) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/index.html", copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(isSplit ? (req.url.split("?")[0]) : "/index.html").then((r) => r || caches.match(isSplit ? "/split/" : "/")))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
