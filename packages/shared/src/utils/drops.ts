import type { SetDrop } from '../types'

// A drop set: the weight goes down and the set goes on without rest. The drops belong to their set, so
// they add reps and volume and nothing else: never a set, a record or a best of their own.

// The server's own limit (models.MaxSetDrops).
export const MAX_SET_DROPS = 20

export const canAddDrop = (drops: readonly unknown[] | null | undefined): boolean => (drops ?? []).length < MAX_SET_DROPS

export const addDrop = <T extends { reps: number; weight: number }>(drops: T[] | null | undefined): T[] =>
  canAddDrop(drops) ? [...(drops ?? []), { reps: 0, weight: 0 } as T] : drops!

export const editDrop = <T extends { reps: number; weight: number }>(drops: T[], index: number, patch: { reps?: number; weight?: number }): T[] =>
  drops.map((d, i) => (i === index ? { ...d, ...patch } : d))

export const removeDrop = <T>(drops: T[], index: number): T[] => drops.filter((_, i) => i !== index)

// The drops worth saving: a row left empty was never done.
export const filledDrops = <T extends { reps: number; weight: number }>(drops: T[] | null | undefined): T[] =>
  (drops ?? []).filter((d) => d.reps > 0 || d.weight > 0)

export const dropsVolume = (drops: SetDrop[] | null | undefined): number =>
  (drops ?? []).reduce((n, d) => n + (Number(d.reps) || 0) * (Number(d.weight) || 0), 0)

// Joins a set's text and its drops: "100 kg × 12 → 80 kg × 10".
export const DROP_ARROW = ' → '
