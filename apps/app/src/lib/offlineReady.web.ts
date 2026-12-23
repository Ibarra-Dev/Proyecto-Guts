import { useEffect } from 'react'
import { WHOLE_WEIGHT, i18n } from '@lyftr/shared'
import { client, useAuthStore, useLanguageStore, useServerStore } from './lyftr'
import { CATALOG_KEY, keptReads } from './keptReads'
import { useShowingKept } from './offlineState'
import { storage } from './storage'

const AFTER_LAUNCH_MS = 8000
const CATALOG_EVERY_MS = 3 * 24 * 60 * 60 * 1000

// Fetched before they are needed: a tab never opened with signal would otherwise be empty without it.
async function keepEssentials(account: string) {
  const page = { offset: 0, limit: 20 }
  const quietly = (p: Promise<unknown>) => p.catch(() => undefined)
  const programs = await client.programAPI.list(page).catch(() => null)
  // No answer, or one from the phone's own copy: there is no signal to use.
  if (!programs || useShowingKept.getState().kept) return
  for (const p of programs.slice(0, 10)) await quietly(client.programAPI.get(p.id))
  await quietly(client.workoutAPI.list(page))
  await quietly(client.weightAPI.list(page))
  await quietly(client.weightAPI.list({ limit: WHOLE_WEIGHT }))
  await quietly(client.weightAPI.stats())
  await quietly(client.savedFoodsAPI.list())
  await quietly(client.characterAPI.get())

  const mark = `${account}|${i18n.resolvedLanguage}`
  const [last, at] = (await storage.get(CATALOG_KEY))?.split('#') ?? []
  if (last === mark && Date.now() - Number(at) < CATALOG_EVERY_MS) return
  await client.exerciseAPI.keepAll()
  if (useShowingKept.getState().kept) return
  await storage.set(CATALOG_KEY, `${mark}#${Date.now()}`)
}

// Keeps the app itself (public/sw.js) and the person's data on the phone, so it opens with no signal.
export function useOfflineReady() {
  useEffect(() => {
    if (__DEV__ || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])

  const userId = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : undefined))
  const serverUrl = useServerStore((s) => s.serverUrl)
  const language = useLanguageStore((s) => s.preference)
  useEffect(() => {
    if (!keptReads || userId == null) return
    // Asks the browser not to clear this site under storage pressure: the session and any workout
    // still waiting to upload are in there.
    void navigator.storage?.persist?.().catch(() => {})
    const timer = setTimeout(() => { void keepEssentials(`${userId}@${serverUrl}`).catch(() => {}) }, AFTER_LAUNCH_MS)
    return () => clearTimeout(timer)
  }, [userId, serverUrl, language])
}
