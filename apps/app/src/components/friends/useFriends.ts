import { useCallback, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import type { TFunction } from 'i18next'
import { friendsOn, type Friends } from '@lyftr/shared'
import { client, useServerInfo } from '../../lib/lyftr'

/** What to call someone on screen, who may have set no name. */
export const friendName = (t: TFunction, name: string): string => name || t('friends.unnamed')

/** A code as it is read out: ABCD-EFGH. The server takes it with or without the dash. */
export const codeLabel = (code: string): string => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)

// A reply of another shape (a proxy, an older server) is a failure, not an empty list of friends.
const isFriends = (f: Friends | null | undefined): f is Friends =>
  !!f && !!f.me && [f.friends, f.incoming, f.outgoing, f.programs].every(Array.isArray)

// Read on every focus: the other side answers whenever they like. A failed re-read keeps what is shown.
// Nothing of it is kept on the phone for offline (keptReads): it is other people's data.
export function useFriends() {
  const on = friendsOn(useServerInfo())
  const [data, setData] = useState<Friends | null>(null)
  const [error, setError] = useState<unknown>(null)
  const reload = useCallback(async () => {
    try {
      const f = await client.friendAPI.list()
      if (!isFriends(f)) throw new Error('unreadable')
      setData(f)
      setError(null)
    } catch (err) {
      setError(err)
    }
  }, [])
  useFocusEffect(useCallback(() => { if (on) void reload() }, [on, reload]))
  return { on, data, error, reload }
}
