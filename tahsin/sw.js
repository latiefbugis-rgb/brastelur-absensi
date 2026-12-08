// Service worker Catatan Tahsin: aplikasi bisa dipasang di HP, jalan offline,
// dan menerima voice note yang dibagikan dari WhatsApp (Android).
const CACHE = 'tahsin-v1';
const AUDIO_CACHE = 'tahsin-audio';
const FILES = ['./', './index.html', './app.js', './manifest.json', './icon-192.png', './icon-512.png', './amiri-quran.woff2', './quran.json'];
const TETAP = ['quran.json', 'amiri-quran.woff2']; // jarang berubah: ambil dari simpanan dulu

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== AUDIO_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;

  // Audio dibagikan dari aplikasi lain (WhatsApp → Bagikan → Catatan Tahsin)
  if (e.request.method === 'POST' && u.pathname.endsWith('/terima-audio')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const f = fd.getAll('audio').find(x => x && x.size);
        if (f) {
          const c = await caches.open(AUDIO_CACHE);
          await c.put(new URL('draft-audio', self.registration.scope).href, new Response(f, {
            headers: { 'content-type': f.type || 'audio/ogg', 'x-name': encodeURIComponent(f.name || 'voice-note') },
          }));
        }
      } catch (err) { /* tetap buka aplikasi */ }
      return Response.redirect(new URL('./?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;

  if (TETAP.some(f => u.pathname.endsWith('/' + f))) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
    })));
    return;
  }
  // Selain itu: ambil versi terbaru dari internet, pakai simpanan saat offline
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
