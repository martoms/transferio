/* global self, caches */
// The build replaces these literals with one coherent set of public application files.
const version = '__VERSION__'
const paths = ['__FILES__']
const namespace = 'transferio-app-shell-v1:'
const cacheName = namespace + version
const allowed = new Set(paths)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          paths.map(
            (path) => new Request(path, { cache: 'reload', credentials: 'omit', redirect: 'error' })
          )
        )
      )
  )
  // No skipWaiting: an in-progress transfer must not change versions mid-session.
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(namespace) && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })()
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (
    req.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.search ||
    req.headers.has('Authorization') ||
    req.headers.has('Range')
  )
    return
  const path = req.mode === 'navigate' && url.pathname === '/' ? '/index.html' : url.pathname
  if (!allowed.has(path)) return
  event.respondWith(
    caches.open(cacheName).then(async (cache) => (await cache.match(path)) || fetch(req))
  )
})
