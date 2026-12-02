/* GINA Asthma Mastery: offline support for the installed app.
   Pages and content are fetched from the network first (so updates arrive at once) and fall back to the cached copy offline.
   version.json is never cached. Patient data is not here: it stays in the browser's own storage. */
const CACHE = "asthma-mastery-v4";
const SHELL = ["/", "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png", "/icons/favicon-32.png",
  "/content/config.js", "/content/gina-2026/meta.js", "/content/gina-2026/topics.js", "/content/gina-2026/data.js",
  "/content/gina-2026/learning.js", "/content/gina-2026/whatsnew.js", "/content/gina-2026/consultant.js", "/content/gina-2026/studybank.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin || u.pathname === "/version.json") return;
  const page = req.mode === "navigate" || u.pathname === "/" || u.pathname === "/index.html";
  const key = page ? "/" : u.pathname;
  e.respondWith(fetch(req, { cache: "no-store" })
    .then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(key, c)); } return r; })
    .catch(() => caches.match(key).then(m => m || caches.match("/"))));
});
