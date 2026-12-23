import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import type { Character } from '@lyftr/shared'
import { useAuthStore } from '../../lib/lyftr'
import { growthSince, readSeen, writeSeen, type Growth, type Seen } from './growth'

// What the character gained since this person last looked at it. Read again on every focus, so Home stops
// announcing what was just celebrated on his own screen.
export function useGrowth(character: Character | null) {
  const userId = useAuthStore((s) => s.user?.id)
  const [state, setState] = useState<{ growth: Growth; seen: Seen | null; read: boolean }>({ growth: 'none', seen: null, read: false })
  const level = character?.level
  const stage = character?.stage
  useFocusEffect(useCallback(() => {
    if (userId == null || level == null || stage == null) return
    let live = true
    void readSeen(userId).then((seen) => {
      if (!live) return
      const growth = growthSince(seen, { level, stage })
      // The first look, or a level taken back, is where counting starts from.
      if (growth === 'none' && (seen?.level !== level || seen.stage !== stage)) void writeSeen(userId, { level, stage })
      setState({ growth, seen, read: true })
    })
    return () => { live = false }
  }, [userId, level, stage]))
  const markSeen = useCallback(() => {
    if (userId != null && level != null && stage != null) void writeSeen(userId, { level, stage })
  }, [userId, level, stage])
  // Until it is read, a new form could be given away before its scene.
  return { growth: state.growth, seen: state.seen, pending: userId != null && !state.read, markSeen }
}
