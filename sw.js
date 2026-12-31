// Щоб сайт відкривався як програма й без інтернету. Спершу завжди свіжі файли з мережі, копія лише про запас.
// Тут лише код сайту: нотатки, токени й чужі сервіси сюди не потрапляють
const BOX = 'arta-shell';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), key = u.origin + u.pathname;
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) e.waitUntil(box.put(key, r.clone())); return r; }
    catch (err) { const old = await box.match(key); if (old) return old; throw err; }
  })());
});
