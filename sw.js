// Keeps the app opening without a connection. Always tries the network first, so updates arrive right away.
const KEEP = 'halfsies-1';
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== KEEP).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.url.split('?')[0]; // never store what someone shared
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(KEEP).then(k => k.put(key, c)); } return r; }).catch(() => caches.match(key).then(r => r || Response.error())));
});
