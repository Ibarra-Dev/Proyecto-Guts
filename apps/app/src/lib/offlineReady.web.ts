import { useEffect } from 'react'
import { WHOLE_WEIGHT, i18n } from '@lyftr/shared'
import { client, useAuthStore, useLanguageStore, useServerStore } from './lyftr'
import { NUTRITION } from './features'
import { CATALOG_KEY, keptReads } from './keptReads'
import { useSavingApp, useShowingKept, type Saving } from './offlineState'
import { storage } from './storage'

const AFTER_LAUNCH_MS = 8000
// The pages app/(tabs)/index.tsx asks for.
const HOME_WORKOUTS = 84
const HOME_PROGRAMS = 100
const CATALOG_EVERY_MS = 3 * 24 * 60 * 60 * 1000

// Fetched before they are needed: a tab never opened with signal would otherwise be empty without it.
// True once all of it is here.
async function keepEssentials(account: string, first: boolean): Promise<boolean> {
  const page = { offset: 0, limit: 20 }
  const quietly = (p: Promise<unknown>) => p.catch(() => undefined)
  const programs = await client.programAPI.list(page).catch(() => null)
  // No answer, or one from the phone's own copy: there is no signal to use.
  if (!programs || useShowingKept.getState().kept) return false
  for (const p of programs.slice(0, 10)) await quietly(client.programAPI.get(p.id))
  await quietly(client.workoutAPI.list(page))
  // What Home asks for: without its workouts it opens on an error.
  await quietly(client.workoutAPI.list({ limit: HOME_WORKOUTS }))
  await quietly(client.programAPI.list({ limit: HOME_PROGRAMS }))
  await quietly(client.weightAPI.list(page))
  await quietly(client.weightAPI.list({ limit: WHOLE_WEIGHT }))
  await quietly(client.weightAPI.stats())
  await quietly(client.bodyAPI.profile())
  await quietly(client.bodyAPI.measurements())
  if (NUTRITION) await quietly(client.savedFoodsAPI.list())
  await quietly(client.characterAPI.get())
  await quietly(client.statsAPI.progress())

  const mark = `${account}|${i18n.resolvedLanguage}`
  const [last, at] = (await storage.get(CATALOG_KEY))?.split('#') ?? []
  if (!first && last === mark && Date.now() - Number(at) < CATALOG_EVERY_MS) return true
  await client.exerciseAPI.keepAll()
  if (useShowingKept.getState().kept) return false
  await storage.set(CATALOG_KEY, `${mark}#${Date.now()}`)
  return true
}

const NOTICE_MS = 8000
const pause = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms) })

// Starts saving the app's files (public/sw.js), or finds that already going or done. Undefined where
// the browser offers no such thing. With no signal the script cannot be checked, and what is here stands.
const register = async () => {
  if (__DEV__ || !('serviceWorker' in navigator)) return undefined
  return navigator.serviceWorker.register('/sw.js').catch(() => navigator.serviceWorker.getRegistration())
}

const filesSaved = (reg: ServiceWorkerRegistration) => new Promise<void>((resolve, reject) => {
  const worker = reg.active ?? reg.waiting ?? reg.installing
  const look = () => {
    if (worker?.state === 'activated') resolve()
    else if (!worker || worker.state === 'redundant') reject(new Error('install broke off'))
  }
  worker?.addEventListener('statechange', look)
  look()
})

// The first time on this phone is said on screen, because closing the app meanwhile undoes it. It is
// ready only with the person's data too: the files alone open on an error. Later launches are quiet.
async function getReady(account: string, live: () => boolean) {
  const reg = await register()
  const first = !!reg && (!reg.active || !(await storage.get(CATALOG_KEY))?.startsWith(`${account}|`))
  const say = (saving: Saving | null) => { if (first && live()) useSavingApp.getState().set(saving) }
  const keepPictures = () => reg?.active?.postMessage('keep-rest')
  say('saving')
  try {
    if (reg) await filesSaved(reg)
    if (!first) {
      keepPictures()
      await pause(AFTER_LAUNCH_MS)
    }
    if (!live()) return
    const all = await keepEssentials(account, first)
    say(all ? 'saved' : 'failed')
    if (first) keepPictures()
  } catch {
    say('failed')
  }
  if (first) await pause(NOTICE_MS)
  say(null)
}

// Keeps the app itself (public/sw.js) and the person's data on the phone, so it opens with no signal.
export function useOfflineReady() {
  // Before sign-in too: the files are the same for everyone, and the person is reading or typing.
  useEffect(() => { void register() }, [])

  const userId = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : undefined))
  const serverUrl = useServerStore((s) => s.serverUrl)
  const language = useLanguageStore((s) => s.preference)
  useEffect(() => {
    if (!keptReads || userId == null) return
    // Asks the browser not to clear this site under storage pressure: the session and any workout
    // still waiting to upload are in there.
    void navigator.storage?.persist?.().catch(() => {})
    let live = true
    void getReady(`${userId}@${serverUrl}`, () => live).catch(() => {})
    return () => {
      live = false
      useSavingApp.getState().set(null)
    }
  }, [userId, serverUrl, language])
}
