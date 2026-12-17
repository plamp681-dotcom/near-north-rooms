// Offline support: the app shell, the last meeting list, and map tiles you've already seen.
const VERSION = "nnr-v37";
const SHELL = `${VERSION}-shell`, DATA = `${VERSION}-data`, TILES = `${VERSION}-tiles`;
const MAX_TILES = 800;

const SHELL_FILES = [
  "./", "index.html", "css/app.css?v=37", "manifest.webmanifest",
  "js/app.js?v=37", "js/config.js?v=37", "js/data.js?v=37", "js/time.js?v=37", "js/types.js?v=37", "js/ui.js?v=37",
  "js/extras.js?v=37", "js/suggest.js?v=37", "js/calendar.js?v=37", "js/scenery.js?v=37", "js/events.js?v=37", "js/suggest-event.js?v=37", "js/weather.js?v=37", "js/sponsors.js?v=37", "js/quotes.js?v=37",
  "fonts/jost.woff2", "fonts/josefin-sans.woff2", "fonts/great-vibes.woff2",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "vendor/maplibre/maplibre-gl.js", "vendor/maplibre/maplibre-gl.css", "vendor/maplibre/leaflet-maplibre-gl.js",
  "icons/star.svg", "icons/icon-192.png", "icons/icon-512.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw new Error("offline");
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req);              // exact URL, so ?v= bumps always fetch fresh
  const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || fresh;
}

async function tile(req) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    cache.put(req, res.clone());
    cache.keys().then(keys => { if (keys.length > MAX_TILES) keys.slice(0, keys.length - MAX_TILES).forEach(k => cache.delete(k)); });
  }
  return res;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "tile.openstreetmap.org" || url.hostname === "tiles.openfreemap.org") return e.respondWith(tile(req));
  if (url.pathname.endsWith("/rest/v1/community_meetings")) return e.respondWith(networkFirst(req, DATA));
  if (url.origin !== location.origin) return;
  if (url.pathname.includes("/data/")) return e.respondWith(networkFirst(req, DATA));
  if (req.mode === "navigate") return e.respondWith(networkFirst(req, SHELL).catch(() => caches.match("index.html")));
  e.respondWith(staleWhileRevalidate(req));
});
