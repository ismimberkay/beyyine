const CACHE_NAME = 'beyyine-shell-v1'
const BYPASS_HOSTS = [
  'generativelanguage.googleapis.com',
  'openrouter.ai',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll([
          './',
          './index.html',
          './manifest.webmanifest',
          './favicon.svg',
          './icons/icon-192.png',
          './icons/icon-512.png',
        ]),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

function shouldBypassRequest(request) {
  if (request.method !== 'GET') {
    return true
  }
  const url = new URL(request.url)
  if (BYPASS_HOSTS.includes(url.hostname)) {
    return true
  }
  if (url.hostname === 'localhost' && url.port === '11434') {
    return true
  }
  if (url.origin !== self.location.origin) {
    return true
  }
  if (/\/data\/[^/]+\.json$/i.test(url.pathname)) {
    return true
  }
  return false
}

self.addEventListener('fetch', (event) => {
  if (shouldBypassRequest(event.request)) {
    return
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy))
          }
          return response
        })
        .catch(() =>
          caches
            .match(event.request)
            .then((cached) => cached || caches.match('./index.html'))
            .then(
              (res) =>
                res ||
                new Response('Offline', { status: 503, statusText: 'Offline' }),
            ),
        ),
    )
    return
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            return caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, copy))
              .catch(() => {})
              .then(() => response)
          }
          return response
        })
        .catch(
          () =>
            cached ||
            new Response('Offline', { status: 503, statusText: 'Offline' }),
        )

      if (cached) {
        event.waitUntil(networkFetch)
        return cached
      }
      return networkFetch
    }),
  )
})
