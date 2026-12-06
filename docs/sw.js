/* The Whole You: offline play. Saves the whole game on this device the first time it is opened, then plays with no internet.
   Bump VERSION on every release so the new files replace the old ones. */
const VERSION = 'twy-v72';
const FILES = [
  './',
  'index.html',
  'privacy.html',
  'manifest.webmanifest',
  'lib/three-r147-bundle.js',
  'fonts/bungee-latin.woff2',
  'fonts/fredoka-latin.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'models/hero_max.txt',
  'models/hum_mia.txt',
  'models/hum_dad.txt',
  'models/hum_xbot.txt',
  'models/hum_robot.txt'
];

async function saveAll() {
  const cache = await caches.open(VERSION);
  for (const f of FILES) {
    if (await cache.match(f)) continue;
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      try {
        const r = await fetch(f, { cache: 'no-cache' });
        if (r.ok) { await cache.put(f, r); ok = true; }
      } catch (e) { /* retry */ }
    }
    if (!ok) throw new Error('could not save ' + f);
  }
}

self.addEventListener('install', e => {
  e.waitUntil(saveAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // the anonymous play count goes straight to the network
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(req);
    } catch (err) {
      if (isPage) { const home = await cache.match('index.html'); if (home) return home; }
      throw err;
    }
  })());
});

self.addEventListener('message', e => {
  if (!e.data || e.data.t !== 'status') return;
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    let have = 0;
    for (const f of FILES) if (await cache.match(f)) have++;
    e.source && e.source.postMessage({ t: 'status', have, total: FILES.length, version: VERSION });
  })());
});
