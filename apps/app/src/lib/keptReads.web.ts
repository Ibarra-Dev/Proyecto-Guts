import { WHOLE_CATALOG, type KeptAnswer, type KeptReadsStore } from '@lyftr/shared'

// Cache Storage and not localStorage: the exercise catalog alone would fill most of the latter's 5 MB,
// and the workouts waiting to upload live there. Browsers offer it on https and localhost only, so
// an instance opened over plain http keeps nothing and works as it did.
const NAME = 'forja-reads'
// Days of the diary and pages of history add up. The oldest go first.
const MOST = 400
const address = (key: string) => `/__kept/${encodeURIComponent(key)}`

const inBrowser: KeptReadsStore = {
  get: async (key) => {
    const hit = await (await caches.open(NAME)).match(address(key))
    return hit ? ((await hit.json()) as KeptAnswer) : null
  },
  set: async (key, answer) => {
    const cache = await caches.open(NAME)
    await cache.put(address(key), new Response(JSON.stringify(answer), { headers: { 'Content-Type': 'application/json' } }))
    const all = await cache.keys()
    // The whole catalog is asked for days apart, so by age alone it would be the first to go.
    const old = all.filter((r) => !decodeURIComponent(r.url).includes(`limit=${WHOLE_CATALOG}`)).slice(0, Math.max(0, all.length - MOST))
    await Promise.all(old.map((r) => cache.delete(r)))
  },
  clear: async () => { await caches.delete(NAME) },
}

// Whose whole catalog is kept, in which language, and since when.
export const CATALOG_KEY = 'lyftr_catalog_kept'

export const keptReads: KeptReadsStore | undefined = typeof caches === 'undefined' ? undefined : inBrowser
