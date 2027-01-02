// Pages: network first, so updates arrive straight away. Hashed assets: cache first.
const C = 'streakbound-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.pathname.includes('/press/') || /\.(mp4|webm)$/.test(u.pathname)) return // a film is asked for in parts, which cannot be kept
  const save = r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)) } return r }
  e.respondWith(u.pathname.includes('/assets/')
    ? caches.match(e.request, { ignoreVary: true }).then(h => h || fetch(e.request).then(save))
    : fetch(e.request).then(save).catch(() => caches.match(e.request).then(h => h || caches.match('./'))))
})
// What a page had already fetched before this was here to keep it. Taken from the browser's own memory where it can be.
self.addEventListener('message', e => { if (Array.isArray(e.data)) e.waitUntil(caches.open(C).then(c => Promise.all(e.data.map(async u => { try { if (!await c.match(u, { ignoreVary: true })) { const r = await fetch(u); if (r.ok) await c.put(u, r) } } catch { /* next time, then */ } })))) })
