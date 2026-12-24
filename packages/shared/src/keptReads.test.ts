import { createClient } from './client'
import { KEPT_AFTER_MS, KEPT_WHILE_SILENT_MS, WHOLE_WEIGHT, searchKeptExercises, type KeptAnswer } from './keptReads'
import { STORAGE_KEYS, type StorageAdapter } from './storage'
import type { Exercise } from './types'

const setup = async (locale = 'es', startSilent = false) => {
  const m = new Map<string, string>([[STORAGE_KEYS.user, JSON.stringify({ id: 7 })], [STORAGE_KEYS.access, 'a']])
  const storage: StorageAdapter = {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v) => { m.set(k, v) },
    remove: async (k) => { m.delete(k) },
  }
  const answers = new Map<string, KeptAnswer>()
  const heard: boolean[] = []
  const client = createClient(storage, {
    getLocale: () => locale,
    startSilent,
    onKept: (k) => heard.push(k),
    keptReads: { get: async (k) => answers.get(k) ?? null, set: async (k, a) => { answers.set(k, a) }, clear: async () => answers.clear() },
  })
  let reply: (config: any) => Promise<unknown> = async () => []
  client.api.defaults.adapter = async (config: any) => ({ data: { data: await reply(config) }, status: 200, statusText: 'OK', headers: {}, config })
  const settle = () => new Promise((r) => setImmediate(r))
  return { client, m, answers, heard, settle, answer: (f: typeof reply) => { reply = f } }
}
const silence = async () => { throw Object.assign(new Error('Network Error'), { isAxiosError: true }) }

const ex = (id: number, name: string, extra: Partial<Exercise> = {}) =>
  ({ id, name, muscle_group: 'chest', secondary_muscles: [], category: 'strength', equipment: 'barbell', description: '', ...extra }) as Exercise

afterEach(() => jest.useRealTimers())

it('answers a read from the kept copy when the server says nothing', async () => {
  const s = await setup()
  s.answer(async () => [{ id: 1 }])
  await s.client.programAPI.list({ limit: 20 })
  await s.settle()
  s.answer(silence)
  expect(await s.client.programAPI.list({ limit: 20 })).toEqual([{ id: 1 }])
  expect(s.heard).toEqual([false, true])
  await expect(s.client.programAPI.list({ limit: 50 })).rejects.toThrow('Network Error')
})

it('does not hide an error the server did give', async () => {
  const s = await setup()
  await s.client.workoutAPI.list()
  await s.settle()
  s.answer(async () => { throw Object.assign(new Error('boom'), { response: { status: 500 } }) })
  await expect(s.client.workoutAPI.list()).rejects.toThrow('boom')
})

it('keeps one account from another, and nothing signed out', async () => {
  const s = await setup()
  s.answer(async () => [{ id: 1 }])
  await s.client.weightAPI.list()
  await s.settle()
  s.answer(silence)
  s.m.set(STORAGE_KEYS.user, JSON.stringify({ id: 8 }))
  await expect(s.client.weightAPI.list()).rejects.toThrow()
  s.m.delete(STORAGE_KEYS.user)
  await expect(s.client.weightAPI.list()).rejects.toThrow()
})

it('does not keep an answer that lands after sign-out', async () => {
  const s = await setup()
  s.answer(async () => { s.m.delete(STORAGE_KEYS.user); return [{ id: 1 }] })
  await s.client.weightAPI.list()
  await s.settle()
  expect(s.answers.size).toBe(0)
})

it('never keeps settings or a food search', async () => {
  const s = await setup()
  await s.client.userAPI.getSettings()
  await s.client.foodAPI.search('pan')
  await s.settle()
  expect(s.answers.size).toBe(0)
})

it('shows the copy when the answer is slow, but not one older than a change made here', async () => {
  const s = await setup()
  s.answer(async () => [{ id: 1 }])
  await s.client.workoutAPI.list()
  await s.settle()
  jest.useFakeTimers({ now: Date.now() + 1000 })
  s.answer(() => new Promise(() => {}))
  const slow = s.client.workoutAPI.list()
  await jest.advanceTimersByTimeAsync(KEPT_AFTER_MS)
  expect(await slow).toEqual([{ id: 1 }])

  s.answer(async () => ({}))
  await s.client.workoutAPI.delete(1)
  s.answer(() => new Promise(() => {}))
  let settled = false
  void s.client.workoutAPI.list().then(() => { settled = true })
  await jest.advanceTimersByTimeAsync(KEPT_AFTER_MS + 1000)
  expect(settled).toBe(false)
})

it('opened from its kept files, waits less for a copy but no less for a read it has none of', async () => {
  const s = await setup('es', true)
  s.answers.set('7@/api/v1|/programs?limit=20&locale=es', { at: Date.now(), body: { data: [{ id: 1 }] } })
  jest.useFakeTimers()
  let late = () => {}
  s.answer((config) => new Promise((r) => { if (config.url === '/weight') late = () => r([{ id: 2 }]) }))
  const weight = s.client.weightAPI.list({ limit: 20 })
  const programs = s.client.programAPI.list({ limit: 20 })
  await jest.advanceTimersByTimeAsync(KEPT_WHILE_SILENT_MS)
  late()
  expect(await weight).toEqual([{ id: 2 }])
  expect(await programs).toEqual([{ id: 1 }])
})

it('while the server is silent, gives up at once on a read it has no copy of', async () => {
  const s = await setup()
  await s.client.workoutAPI.list()
  await s.settle()
  jest.useFakeTimers({ now: Date.now() + 1000 })
  s.answer(() => new Promise(() => {}))
  const first = s.client.workoutAPI.list()
  await jest.advanceTimersByTimeAsync(KEPT_AFTER_MS)
  await first
  const failed = expect(s.client.foodAPI.stats('2026-12-23')).rejects.toMatchObject({ code: 'ECONNABORTED' })
  await jest.advanceTimersByTimeAsync(KEPT_WHILE_SILENT_MS)
  await failed
})

it('cuts the weight trend from the whole list, whatever day it starts on', async () => {
  const s = await setup()
  s.answer(async () => [{ id: 2, logged_on: '2026-12-20' }, { id: 1, logged_on: '2026-11-01' }])
  await s.client.weightAPI.list({ limit: WHOLE_WEIGHT })
  await s.settle()
  s.answer(silence)
  expect((await s.client.weightAPI.list({ limit: WHOLE_WEIGHT, from: '2026-12-01' })).map((w) => w.id)).toEqual([2])
})

it('searches the kept catalog for a query never made with signal', async () => {
  const s = await setup()
  s.answer(async (c) => (c.params.mine ? [ex(9, 'Mi remo', { is_custom: true })] : [ex(1, 'Aperturas'), ex(2, 'Press de banca'), ex(3, 'Extensión de tríceps')]))
  await s.client.exerciseAPI.keepAll()
  await s.settle()
  s.answer(silence)
  expect((await s.client.exerciseAPI.list({ q: 'triceps', page: 1 })).map((e) => e.id)).toEqual([3])
  expect((await s.client.exerciseAPI.list({ mine: true })).map((e) => e.id)).toEqual([9])
  expect((await s.client.exerciseAPI.get(9)).name).toBe('Mi remo')
  await expect(s.client.exerciseAPI.get(44)).rejects.toThrow()
})

it('ranks, filters and pages as the server does', () => {
  const all = [ex(1, 'Bench Press'), ex(2, 'Incline Press', { equipment: 'dumbbell' }), ex(3, 'Press'), ex(4, 'Press Up'), ex(5, 'Express Row')]
  expect(searchKeptExercises(all, { q: 'press' }).map((e) => e.id)).toEqual([3, 4, 1, 2, 5])
  expect(searchKeptExercises(all, { equipment: 'dumbbell' }).map((e) => e.id)).toEqual([2])
  expect(searchKeptExercises(all, { limit: 2, page: 2 }).map((e) => e.id)).toEqual([3, 4])
  expect(searchKeptExercises(all, { limit: 2, page: 4 })).toEqual([])
})

it('calls the catalog kept only once it is written', async () => {
  const s = await setup()
  let write = () => {}
  const slow = createClient(
    { get: async (k) => s.m.get(k) ?? null, set: async () => {}, remove: async () => {} },
    { keptReads: { get: async () => null, set: () => new Promise((r) => { const before = write; write = () => { before(); r() } }), clear: async () => {} } },
  )
  slow.api.defaults.adapter = async (config: any) => ({ data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config })
  let done = false
  const all = slow.exerciseAPI.keepAll().then(() => { done = true })
  for (let i = 0; i < 5; i++) await s.settle()
  expect(done).toBe(false)
  write()
  await all
})
