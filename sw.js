// Newest version when online, last saved version when offline or slow.
const C = 'mining-deals-v22';
const FILES = ['./', 'deals.json', 'cards.json', 'timelines.json', 'timeline.js', 'map.js', 'other.js', 'other.json', 'passages/dure.txt', 'passages/merin-aspic.txt', 'passages/estraven.txt', 'quiz.js', 'quiz.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mining-deals-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  e.respondWith((async () => {
    const c = await caches.open(C), key = e.request.mode === 'navigate' ? './' : e.request, old = await c.match(key);
    if (font && old) return old;
    const net = fetch(e.request, font ? {} : {cache: 'no-cache'}).then(async r => {
      if (r.ok) await c.put(key, r.clone());
      return r;
    });
    if (!old) return net;
    e.waitUntil(net.catch(() => {}));
    const slow = new Promise(ok => setTimeout(ok, 4000, null));
    const r = await Promise.race([net.catch(() => null), slow]);
    return r && r.ok ? r : old.clone();
  })());
});
