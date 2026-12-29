// Service worker: keeps the whole app in the browser, so that it opens without a
// connection. The build fills in the two values below (see plugin.ts).
//
// All files of a version are stored together and only used together. A new version
// is stored next to the running one, and takes over once the player says so, or
// when no tab with the app is open any more. If any of its files can't be loaded,
// the old version stays.
const VERSION = '__VERSION__'
const FILES = ['__FILES__']

const { scope } = self.registration
// With the scope, since other apps on the same host see the same caches
const CACHE_PREFIX = `piano-trainer ${scope} `
const CACHE = CACHE_PREFIX + VERSION
const URLS = new Set(FILES.map((file) => new URL(file, scope).href))

self.addEventListener('install', (event) => {
  // Files in assets/ have a new name for new contents. The others are asked for past
  // the browser's own cache, which may hold those of the old version.
  const requests = [...URLS].map(
    (url) => new Request(url, { cache: url.startsWith(`${scope}assets/`) ? 'default' : 'reload' })
  )
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)))
})

self.addEventListener('activate', (event) => {
  const isOld = (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter(isOld).map((name) => caches.delete(name))))
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'take-over') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const { origin, pathname } = new URL(request.url)
  const url = origin + pathname
  const key = url === `${scope}index.html` ? scope : url
  if (!URLS.has(key)) return // Not of this app: as without a service worker

  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key, { ignoreVary: true }))
      .then((stored) => stored ?? fetch(request)) // The browser may have cleared the cache
  )
})
