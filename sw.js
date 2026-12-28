// Primero la red (para que siempre llegue la versión nueva); si no hay señal, lo guardado.
const CACHE = 'kamila-v11';
const BASE = ['./', 'index.html', 'app.css', 'app.js', 'voz.js', 'foto.js', 'nube.js', 'rosa.js', 'facturera.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).hostname.endsWith('workers.dev')) return;   // el servidor de la tienda va directo
  const mio = new URL(e.request.url).origin === location.origin;
  e.respondWith(
    (mio ? fetch(e.request.url, { cache: 'no-store' }) : fetch(e.request))
      .then(res => {
        if (res.ok || res.type === 'opaque') { const copia = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
