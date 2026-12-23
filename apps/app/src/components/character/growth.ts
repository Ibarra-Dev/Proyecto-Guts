import type { Character } from '@lyftr/shared'
import { storage } from '../../lib/storage'

// The level and form this person last saw on this device, so what changed since can be celebrated once.
export interface Seen { level: number; stage: number }
export type Growth = 'none' | 'level' | 'stage'

export const seenKey = (userId: number) => `character.seen.${userId}`

/** Nothing seen yet is not growth: a new device, or an account that arrives with its history. */
export function growthSince(seen: Seen | null, now: Seen): Growth {
  if (!seen) return 'none'
  if (now.stage > seen.stage) return 'stage'
  return now.level > seen.level ? 'level' : 'none'
}

export async function readSeen(userId: number): Promise<Seen | null> {
  try {
    const s = JSON.parse((await storage.get(seenKey(userId))) ?? 'null') as Partial<Seen> | null
    return s && Number.isFinite(s.level) && Number.isFinite(s.stage) ? { level: s.level!, stage: s.stage! } : null
  } catch {
    return null
  }
}

// A failed write only means the same celebration again.
export const writeSeen = (userId: number, c: Pick<Character, 'level' | 'stage'>): Promise<void> =>
  storage.set(seenKey(userId), JSON.stringify({ level: c.level, stage: c.stage })).catch(() => {})
