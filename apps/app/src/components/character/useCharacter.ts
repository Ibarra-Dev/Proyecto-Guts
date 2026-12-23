import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import type { Character } from '@lyftr/shared'
import { client } from '../../lib/lyftr'

// A reply of another shape (a proxy, an older server) is a failure, not a character at level NaN.
const isCharacter = (c: Character | null | undefined): c is Character =>
  !!c && Number.isFinite(c.level) && Number.isFinite(c.level_need) && Number.isFinite(c.stage) && Array.isArray(c.missions) && Array.isArray(c.stages)

// Read on every focus: finishing a workout is what changes it. A failed re-read keeps what is shown.
export function useCharacter() {
  const [character, setCharacter] = useState<Character | null>(null)
  const [error, setError] = useState<unknown>(null)
  const load = useCallback(async () => {
    try {
      const c = await client.characterAPI.get()
      if (!isCharacter(c)) throw new Error('unreadable')
      setCharacter(c)
      setError(null)
    } catch (err) {
      setError(err)
    }
  }, [])
  useFocusEffect(useCallback(() => { void load() }, [load]))
  /** Throws when it could not be changed, for the caller to say so. */
  const choose = useCallback(async (animal: string) => {
    const c = await client.characterAPI.set(animal)
    if (isCharacter(c)) setCharacter(c)
  }, [])
  return { character, error, reload: load, choose }
}
