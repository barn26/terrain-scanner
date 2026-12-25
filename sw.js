// Під час кожного оновлення index.html збільшуйте номер версії
const PREFIX = 'terrain-scanner-';
const CACHE = PREFIX + 'v2.61-1';
const LEAFLET = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png',
  './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', ...LEAFLET];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(err => {
      // свої файли обов'язкові, зовнішній Leaflet — за можливості
      if(!LEAFLET.includes(u)) throw err;
    }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k.startsWith(PREFIX) && k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Leaflet: спочатку з кешу
  if (LEAFLET.includes(req.url)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  // API та тайли карт не перехоплюємо
  if (url.origin !== self.location.origin) return;

  // службові запити перевірки версії не кешуємо
  if (url.searchParams.has('chk')) return;

  // Свої файли: спочатку мережа, без неї — кеш
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
