// Keeps the app's own files on the phone so it opens with no signal. It never touches /api/: what the
// server said is kept, and labelled as such, by the app (packages/shared/src/keptReads.ts).
// scripts/service-worker.mjs fills in the two lines below after each export.
const VERSION = 'dev'
const FILES = { core: [], rest: [] }

const PREFIX = 'forja-app-'
const CACHE = PREFIX + VERSION
// Gym wifi can accept a connection and never answer; the kept page opens after this long.
const PAGE_WAIT_MS = 3000

// A hashed name is the same file for ever, so one an earlier version already holds is copied.
const hashed = (path) => path.startsWith('/_expo/static/') || path.startsWith('/assets/')
async function keep(cache, path) {
  if (await cache.match(path)) return
  const held = hashed(path) ? await caches.match(path) : undefined
  const res = held || (await fetch(path, { cache: hashed(path) ? 'default' : 'no-cache' }))
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  await cache.put(path, res)
}

async function keepRest() {
  const cache = await caches.open(CACHE)
  const queue = [...FILES.rest]
  // Pictures: a missing one costs a picture, so none of them holds up or fails the install.
  const worker = async () => { for (let p = queue.shift(); p; p = queue.shift()) await keep(cache, p).catch(() => {}) }
  await Promise.all([worker(), worker(), worker(), worker()])
}

self.addEventListener('install', (event) => {
  // All of the core or nothing: a version with half its code would open to an error with no signal.
  // No skipWaiting: a page still open may need the last version's files.
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(FILES.core.map((p) => keep(cache, p)))).then(keepRest))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)))
    // The first install takes the open page, so its next chunk is already served from here.
    await self.clients.claim()
  })())
})

const ours = async (path) => (await caches.open(CACHE)).match(path)

// The server first, so a new version shows on the next opening; the kept page when it does not answer
// or the box behind the proxy is down.
async function page(event) {
  const kept = await ours('/index.html')
  const live = fetch(event.request)
  if (!kept) return live
  live.catch(() => {})
  let timer
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(kept), PAGE_WAIT_MS) })
  const answer = live.then((res) => (res.status >= 500 ? kept : res), () => kept)
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') {
    event.respondWith(page(event))
    return
  }
  if (!FILES.core.includes(url.pathname) && !FILES.rest.includes(url.pathname)) return
  event.respondWith(ours(url.pathname).then((kept) => kept || fetch(request)))
})
