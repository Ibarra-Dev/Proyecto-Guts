import { useCallback, useMemo, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import {
  bodyCalories, bodyFat, daysAgoStr, latestSizes, profileReady, reviewPhase, todayStr, WHOLE_WEIGHT,
  type BodyMeasurement, type BodyProfile, type UiMessage, type WeightLog,
} from '@lyftr/shared'
import { client } from '../../lib/lyftr'

// As far back as the review looks (bodyAnalysis.ts, WAIST_WINDOW).
const WEIGHT_DAYS = 84

interface Read { profile: BodyProfile; measurements: BodyMeasurement[]; logs: WeightLog[]; latestLbs: number }

// Everything the body analysis works from, read again each time the screen is come back to. A failed
// refresh keeps what is on screen; `error` is only for having nothing to show.
export function useBody() {
  const [read, setRead] = useState<Read | null>(null)
  const [error, setError] = useState<UiMessage | null>(null)
  const request = useRef(0)

  const reload = useCallback(async () => {
    const id = ++request.current
    try {
      const [profile, measurements, logs, stats] = await Promise.all([
        client.bodyAPI.profile(),
        client.bodyAPI.measurements(),
        client.weightAPI.list({ limit: WHOLE_WEIGHT, from: daysAgoStr(WEIGHT_DAYS) }),
        client.weightAPI.stats(),
      ])
      if (id !== request.current) return
      setRead({ profile, measurements: measurements ?? [], logs: logs ?? [], latestLbs: stats?.latest ?? 0 })
      setError(null)
    } catch (err) {
      if (id === request.current) setError({ key: 'body.loadFailed', cause: err })
    }
  }, [])
  useFocusEffect(useCallback(() => { void reload() }, [reload]))

  const today = todayStr()
  const body = useMemo(() => {
    if (!read) return null
    const { measurements, logs, latestLbs } = read
    const profile = profileReady(read.profile) ? read.profile : null
    return {
      profile, measurements, latestLbs,
      calories: profile && latestLbs > 0 ? bodyCalories(profile, latestLbs, today) : null,
      fat: profile ? bodyFat(profile, latestSizes(measurements)) : null,
      review: profile ? reviewPhase({ profile, logs, measurements, today }) : null,
    }
  }, [read, today])
  return { body, error: read ? null : error, reload }
}

export type Body = NonNullable<ReturnType<typeof useBody>['body']>
