// Opens the app without a connection. Spots, photos and maps always come fresh from the network.
const CACHE = 'snout-out-1', SHELL = ['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png']
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))

const keep = (key, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)) } return res }
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(r => keep('/', r)).catch(() => caches.match('/'))) // newest version first
  else if (url.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => keep(e.request, r)))) // names change with content
  else if (SHELL.includes(url.pathname)) e.respondWith(fetch(e.request).then(r => keep(e.request, r)).catch(() => caches.match(e.request)))
})
