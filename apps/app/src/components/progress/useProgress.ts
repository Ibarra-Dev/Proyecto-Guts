import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { useTranslation, withQueued, type ProgressStats, type UiMessage } from '@lyftr/shared'
import { client } from '../../lib/lyftr'
import { pendingAsWorkout } from '../../lib/pendingUploads'
import { useQueuedWorkouts } from '../dashboard/useQueuedWorkouts'

const NONE: ProgressStats = { sessions: [], exercises: [] }

// The whole history, with the workouts still waiting to upload in it. A failed refresh keeps what is
// on screen; `error` is only for having nothing to show.
export function useProgress() {
  const { i18n } = useTranslation()
  const [saved, setSaved] = useState<ProgressStats | null>(null)
  const [error, setError] = useState<UiMessage | null>(null)
  const request = useRef(0)

  const reload = useCallback(async () => {
    const id = ++request.current
    try {
      const stats = await client.statsAPI.progress()
      if (!Array.isArray(stats?.sessions) || !Array.isArray(stats.exercises)) throw new Error('unreadable')
      if (id !== request.current) return
      setSaved(stats)
      setError(null)
    } catch (err) {
      if (id === request.current) setError({ key: 'progress.loadFailed', cause: err })
      throw err
    }
  }, [])

  // Exercise names come in the app's language.
  useEffect(() => { reload().catch(() => {}) }, [reload, i18n.language])

  // The tab stays mounted: read again when it is come back to, not the first time.
  const focusedOnce = useRef(false)
  useFocusEffect(useCallback(() => {
    if (!focusedOnce.current) { focusedOnce.current = true; return }
    reload().catch(() => {})
  }, [reload]))

  const queued = useQueuedWorkouts((saved ?? NONE).sessions, reload)
  const stats = useMemo(() => (saved ? withQueued(saved, queued.map(pendingAsWorkout)) : null), [saved, queued])
  return { stats, error: saved ? null : error, reload }
}
