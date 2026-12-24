// Guarda los archivos de la app para abrirla sin cobertura. Los datos no pasan por aquí.
const VERSION = 'saidres-__VERSION__', ARCHIVOS = ['__ARCHIVOS__'];
// Las fotos aéreas del plano se quedan en el móvil: en el campo de vuelo no siempre hay cobertura.
const FOTOS = 'plano-1', TOPE = 1200;
async function foto(q) {
  const c = await caches.open(FOTOS), ya = await c.match(q.url);
  if (ya) return ya;
  const r = await fetch(q);
  if (r.ok && r.type !== 'opaque') { await c.put(q.url, r.clone()).catch(() => {}); if (Math.random() < 0.02) { const l = await c.keys(); for (const k of l.slice(0, Math.max(0, l.length - TOPE))) await c.delete(k); } }
  return r;
}
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data === 'actualiza') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('saidres-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === 'GET' && u.host === 'www.ign.es' && u.pathname === '/wmts/pnoa-ma') return e.respondWith(foto(e.request));
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // Una versión entera cada vez: nunca se mezclan archivos de dos versiones.
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request.mode === 'navigate' ? '/' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
