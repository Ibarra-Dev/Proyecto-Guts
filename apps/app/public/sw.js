// Keeps the app's own files on the phone so it opens with no signal. It never touches /api/: what the
// server said is kept, and labelled as such, by the app (packages/shared/src/keptReads.ts).
// scripts/service-worker.mjs fills in the two lines below after each export.
const VERSION = 'dev'
const FILES = { core: [], rest: [] }

const PREFIX = 'forja-app-'
const CACHE = PREFIX + VERSION
// Gym wifi can accept a connection and never answer, or answer for the server with a page of its own;
// the kept page opens after this long. The screen is blank until then.
const PAGE_WAIT_MS = 1500

// A hashed name is the same file for ever, so one an earlier version already holds is copied.
const hashed = (path) => path.startsWith('/_expo/static/') || path.startsWith('/assets/')
async function keep(cache, path) {
  if (await cache.match(path)) return
  const held = hashed(path) ? await caches.match(path) : undefined
  const res = held || (await fetch(path, { cache: hashed(path) ? 'default' : 'no-cache' }))
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  await cache.put(path, res)
}

// A few at a time: a phone on a home upload drops some of ninety requests made at once.
async function keepAll(paths, onFail) {
  const cache = await caches.open(CACHE)
  const queue = [...paths]
  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) await keep(cache, p).catch(() => keep(cache, p)).catch(onFail)
  }
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()])
}

self.addEventListener('install', (event) => {
  // The code only, all of it or nothing: about 1 MB on the wire, which is done before someone closes the
  // app. iOS stops an install that is still going then, and it counts for nothing.
  // No skipWaiting: a page still open may need the last version's files.
  event.waitUntil(keepAll(FILES.core, (err) => { throw err }))
})

// Fonts and pictures come after, asked for by the page on every launch. What is already here is
// skipped, so a launch cut short goes on with the next one, and a missing picture costs a picture.
let keepingRest = null
async function keepRest() {
  let missed = false
  await keepAll(FILES.rest, () => { missed = true })
  // Earlier versions go only now: until then their pictures are the ones shown with no signal.
  if (missed) return
  const names = await caches.keys()
  await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)))
}
self.addEventListener('message', (event) => {
  if (event.data !== 'keep-rest') return
  keepingRest = keepingRest || keepRest().finally(() => { keepingRest = null })
  event.waitUntil(keepingRest)
})

// The first install takes the open page, so its next chunk is already served from here.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

const ours = async (path) => (await caches.open(CACHE)).match(path)

// Marked, so the app does not wait for the same silence again before it shows what it kept (lib/lyftr.ts).
async function keptPage() {
  const kept = await ours('/index.html')
  if (!kept) return undefined
  const headers = new Headers(kept.headers)
  headers.delete('content-encoding')
  headers.delete('content-length')
  return new Response((await kept.text()).replace('<head>', '<head><meta name="opened-from-kept" />'), { headers })
}

// The server first, so a new version shows on the next opening; the kept page when it does not answer,
// or what answers is not the app: the box behind the proxy is down, or a wifi has put its own page there.
async function page(event) {
  const kept = await keptPage()
  const live = fetch(event.request)
  if (!kept) return live
  live.catch(() => {})
  let timer
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(kept), PAGE_WAIT_MS) })
  const answer = live.then((res) => (res.ok ? res : kept), () => kept)
  return Promise.race([answer, late]).finally(() => clearTimeout(timer))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  // The proxy's own redirects, which are not the app.
  if (url.pathname.startsWith('/.well-known/')) return
  if (request.mode === 'navigate') {
    event.respondWith(page(event))
    return
  }
  if (!FILES.core.includes(url.pathname) && !FILES.rest.includes(url.pathname)) return
  event.respondWith((async () => (
    (await ours(url.pathname)) || (hashed(url.pathname) && (await caches.match(url.pathname))) || fetch(request)
  ))())
})
