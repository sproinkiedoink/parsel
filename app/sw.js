// In place of the app's own (web/sw.js), once the site has moved. A tab that still has the app open goes on with what was kept, and so does somebody who is offline; everybody
// else gets what's here now, which is the page that takes them to the new address.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const url = new URL(e.request.url); url.search = ''; url.hash = ''; if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  e.respondWith((async () => {
    if (e.request.mode === 'navigate') { try { return await fetch(e.request, { cache: 'no-cache' }); } catch (x) { const had = await caches.match(url.href); if (had) return had; throw x; } }
    return (url.pathname.includes('/assets/') && await caches.match(url.href)) || fetch(e.request).then(async (r) => (r.ok ? r : (await caches.match(url.href)) || r), async (x) => { const had = await caches.match(url.href); if (had) return had; throw x; });
  })());
});
