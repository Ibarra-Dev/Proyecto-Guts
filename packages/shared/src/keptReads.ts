import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios'
import type { Exercise, WeightLog } from './types'
import { entryDay } from './utils/dateUtils'

// The last answer to each read, kept on the phone so the app still has the person's routines, history
// and exercises with no signal. The platform supplies where they live; without one nothing is kept.
export interface KeptReadsStore {
  get: (key: string) => Promise<KeptAnswer | null>
  set: (key: string, answer: KeptAnswer) => Promise<void>
  clear: () => Promise<void>
}
export interface KeptAnswer { at: number; body: unknown }

// How long a read may go unanswered before the kept copy is shown. Gym wifi accepts a connection and
// says nothing, and the client's own timeout is 20 s or more.
export const KEPT_AFTER_MS = 5000
// Once a copy has stood in for the server, the reads after it wait less, until the server answers one.
export const KEPT_WHILE_SILENT_MS = 1000
// The whole catalog and the person's own exercises, asked for once so the picker can search offline.
export const WHOLE_CATALOG = 2000
// The weigh-ins the trend chart asks for. Its range starts on a new day each day, so an offline
// morning is answered from the whole list.
export const WHOLE_WEIGHT = 1000

// What is worth keeping. Settings have a copy of their own (stores/settings.ts); a food search, a photo
// or an admin page is not something to answer from memory.
const KEPT_PATH = /^\/(workouts|programs|weight|body|stats|character|exercises|food)(\/|$)/
const NEVER_KEPT = /^\/food\/(search|barcode)(\/|$)|\/photo$/

type Params = Record<string, unknown>
const readKey = (owner: string, url: string, params: Params) =>
  `${owner}|${url}?${Object.keys(params).filter((k) => params[k] !== undefined).sort().map((k) => `${k}=${String(params[k])}`).join('&')}`

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** One page of the kept catalog, filtered as GET /exercises filters it. */
export function searchKeptExercises(all: Exercise[], params: Params): Exercise[] {
  const q = fold(String(params.q ?? '').trim())
  const rank = (e: Exercise) => {
    const name = fold(e.name)
    return name === q ? 0 : name.startsWith(q) ? 1 : name.includes(` ${q}`) ? 2 : 3
  }
  const found = all.filter((e) =>
    (!q || fold(e.name).includes(q))
    && (['muscle_group', 'category', 'equipment'] as const).every((k) => !params[k] || e[k] === params[k]))
  // Stable, so names stay in the server's order within a rank.
  if (q) found.sort((a, b) => rank(a) - rank(b))
  const limit = Number(params.limit) || 100
  const start = (Math.max(1, Number(params.page) || 1) - 1) * limit
  return found.slice(start, start + limit)
}

interface Options {
  store: KeptReadsStore
  // Whose answers these are: account and server. Null (signed out) keeps and shows nothing.
  owner: () => Promise<string | null>
  locale: () => Promise<string | null | undefined>
  // The server has already said nothing, before the first read: do not wait the full time again.
  startSilent?: boolean
  // True when a screen was given a kept copy, false when the server answered.
  onKept?: (kept: boolean) => void
}

// Puts the kept copies behind `api.get`. Only silence is answered from them: any reply the server did
// give, an error included, reaches the screen as it always has. The function it returns settles once
// every answer so far is written: a page closed before that has kept nothing of it.
export function keepReads(api: AxiosInstance, { store, owner, locale, startSilent = false, onKept }: Options): () => Promise<void> {
  let written: Promise<unknown> = Promise.resolve()
  const ask = api.get.bind(api)
  // A copy older than the last change made here would bring back what that change replaced.
  let lastWrite = 0
  // A copy was shown and nothing has been heard from the server since.
  let silent = false
  // Only shortens the wait: a read with no copy still gets its full time, the server may just be slow.
  let unheard = startSilent
  api.interceptors.response.use((res) => {
    unheard = false
    if (String(res.config?.method ?? 'get').toLowerCase() !== 'get') lastWrite = Date.now()
    return res
  })

  const recall = async (who: string, url: string, params: Params): Promise<KeptAnswer | null> => {
    const exact = await store.get(readKey(who, url, params))
    if (exact) return exact
    const lang = params.locale
    const whole = async (mine: boolean) => {
      const kept = await store.get(readKey(who, '/exercises', { limit: WHOLE_CATALOG, ...(mine ? { mine: 'true' } : {}), locale: lang }))
      const rows = (kept?.body as { data?: unknown } | undefined)?.data
      return kept && Array.isArray(rows) ? { at: kept.at, rows: rows as Exercise[] } : null
    }
    if (url === '/exercises') {
      const all = await whole(params.mine === 'true')
      return all && { at: all.at, body: { data: searchKeptExercises(all.rows, params) } }
    }
    if (url === '/weight' && params.from && !params.offset) {
      const all = await store.get(readKey(who, url, { limit: WHOLE_WEIGHT, locale: lang }))
      const rows = (all?.body as { data?: unknown } | undefined)?.data
      if (all && Array.isArray(rows)) {
        return { at: all.at, body: { data: (rows as WeightLog[]).filter((w) => entryDay(w) >= String(params.from)) } }
      }
    }
    const id = /^\/exercises\/(\d+)$/.exec(url)?.[1]
    if (id) {
      for (const mine of [false, true]) {
        const all = await whole(mine)
        const row = all?.rows.find((e) => e.id === Number(id))
        if (all && row) return { at: all.at, body: { data: row } }
      }
    }
    return null
  }

  const get = async (url: string, config?: AxiosRequestConfig): Promise<AxiosResponse> => {
    const who = KEPT_PATH.test(url) && !NEVER_KEPT.test(url) ? await owner().catch(() => null) : null
    if (!who) return ask(url, config)
    const params: Params = { ...(config?.params as Params | undefined), locale: (await locale()) ?? undefined }
    const key = readKey(who, url, params)
    const asked = Date.now()
    const kept = async (slow: boolean): Promise<AxiosResponse | null> => {
      const copy = await recall(who, url, params).catch(() => null)
      if (!copy) {
        // Nothing to show and nobody answering: say so now, not when the client's own time is up.
        if (slow && silent) throw Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })
        return null
      }
      if (slow && copy.at < lastWrite) return null
      silent = true
      onKept?.(true)
      return { data: copy.body, status: 200, statusText: 'kept', headers: {}, config: {} } as unknown as AxiosResponse
    }

    const request = ask(url, config).then((res) => {
      silent = false
      onKept?.(false)
      // Signed out, or changed since it was asked: not this person's to keep, or already old.
      const write = owner().then((now) => (now === who && asked >= lastWrite ? store.set(key, { at: asked, body: res.data }) : undefined)).catch(() => {})
      written = Promise.all([written, write])
      return res
    })
    return new Promise<AxiosResponse>((resolve, reject) => {
      let settled = false
      const answer = (res: AxiosResponse) => { settled = true; resolve(res) }
      const fail = (err: unknown) => { settled = true; reject(err) }
      const timer = setTimeout(() => {
        void kept(true).then((copy) => { if (copy) answer(copy) }, fail)
      }, silent || unheard ? KEPT_WHILE_SILENT_MS : KEPT_AFTER_MS)
      request.then(
        (res) => { clearTimeout(timer); answer(res) },
        async (err) => {
          clearTimeout(timer)
          if (err?.response) silent = false
          // The screen already has its copy: a time-out this late says nothing about now.
          if (settled) return
          const copy = err?.response ? null : await kept(false)
          if (copy) answer(copy)
          else fail(err)
        },
      )
    })
  }
  api.get = get as AxiosInstance['get']
  return async () => { await written }
}
