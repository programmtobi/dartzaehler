// Offline-Betrieb: neueste Version aus dem Netz, sonst aus dem Zwischenspeicher.
// Antwortet das Netz nicht innerhalb von 2 Sekunden, startet die App sofort aus dem Speicher.
const CACHE = "dartzaehler";
const FILES = ["./", "index.html", "style.css", "game.js", "app.js", "manifest.webmanifest", "icon.png"];
const PATIENCE_MS = 2000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const cached = () => caches.match(e.request, { ignoreSearch: true });

  const network = fetch(e.request).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(e.request, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));

  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS)).then(cached);
  e.respondWith(
    Promise.race([network, slow])
      .then((res) => res || network)
      .catch(async () => (await cached()) || Response.error())
  );
});
