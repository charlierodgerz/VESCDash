/* LanePilot service worker: offline app shell + recent map tiles */
const VERSION = '2.0.1';
const SHELL = 'lp-shell-' + VERSION, TILES = 'lp-tiles-v1', TILE_MAX = 1500;
const CORE = ['./', './index.html', './manifest.webmanifest', './pwa.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const EXT = ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'];
const NEVER = /router\.project-osrm\.org|overpass|nominatim|photon|osrm/i;
const TILE_HOST = /(^|\.)server\.arcgisonline\.com$|(^|\.)basemaps\.cartocdn\.com$/;
const SWR_HOST = /^(unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(CORE.concat(EXT).map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    if (!self.registration.active) self.skipWaiting(); // first install: take control at once
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('lp-') && k !== SHELL && k !== TILES) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => {
  const d = e.data || {}, port = e.ports && e.ports[0];
  if (d.type === 'skipWaiting') self.skipWaiting();
  else if (d.type === 'info') caches.open(TILES).then(c => c.keys()).then(k => port && port.postMessage({ version: VERSION, tiles: k.length })).catch(() => port && port.postMessage({ version: VERSION, tiles: 0 }));
  else if (d.type === 'clearTiles') caches.delete(TILES).then(() => port && port.postMessage({ ok: true }));
});

const good = r => r && (r.ok || r.type === 'opaque');
let puts = 0, trimming = false;
async function trimTiles() {
  if (trimming) return; trimming = true;
  try { const c = await caches.open(TILES), k = await c.keys(); for (let i = 0; i < k.length - TILE_MAX; i++) await c.delete(k[i]); } catch (_) {}
  trimming = false;
}
async function tile(req) {
  const c = await caches.open(TILES), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (good(r)) { c.put(req, r.clone()).then(() => { if (++puts % 50 === 0) trimTiles(); }).catch(() => {}); }
  return r;
}
async function swr(e, req, key) {
  const c = await caches.open(SHELL), hit = await c.match(key || req, { ignoreSearch: !!key });
  const net = fetch(req).then(r => { if (good(r) && r.status !== 206) c.put(key || req, r.clone()).catch(() => {}); return r; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  try { return await net; } catch (err) {
    if (req.mode === 'navigate') { const f = await c.match('./index.html') || await c.match('./'); if (f) return f; }
    throw err;
  }
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch (_) { return; }
  if (NEVER.test(u.hostname)) return; // live data only, never cached
  if (TILE_HOST.test(u.hostname)) return e.respondWith(tile(req));
  if (req.mode === 'navigate' && u.origin === location.origin) return e.respondWith(swr(e, req, new URL('./index.html', self.registration.scope).href));
  if (u.origin === location.origin || SWR_HOST.test(u.hostname)) return e.respondWith(swr(e, req));
});
