import type { ProgressExercise, ProgressSession, ProgressStats, Workout } from '../types'
import { addDays, workoutDay } from './dateUtils'
import { trackingTypeOf } from './trackingType'
import { weekStartOf } from './weekPlan'
import { exerciseVolume } from './workout'

// The sums behind the Progress screen, all made from one answer (GET /stats/progress) so every
// period works offline. Days are YYYY-MM-DD strings, each workout's own, and compare as text.

export type ProgressRange = '4w' | '3m' | '1y' | 'all'
export const PROGRESS_RANGES: readonly ProgressRange[] = ['4w', '3m', '1y', 'all']

export type ProgressMetric = 'volume' | 'sets' | 'workouts' | 'minutes'
export const PROGRESS_METRICS: readonly ProgressMetric[] = ['volume', 'sets', 'workouts', 'minutes']

// ── Muscles ─────────────────────────────────────────────────────────────────
// One name per region a person can point at on the body map, so the map, its list and the chart
// never disagree: the figure has one upper back, where the catalog has lats and middle back.
const REGION: Record<string, string> = {
  lats: 'back',
  'middle-back': 'back',
  abductors: 'glutes',
  abs: 'abdominals',
  core: 'abdominals',
  obliques: 'abdominals',
}
export const muscleRegion = (muscle: string): string => REGION[muscle] ?? (muscle || 'other')

export const BODY_REGIONS = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'traps', 'abdominals', 'lower-back',
  'glutes', 'quadriceps', 'hamstrings', 'calves', 'adductors', 'neck',
] as const

// ── Sessions ────────────────────────────────────────────────────────────────

/** The history with the finished workouts still waiting to upload in it. They carry no records: only the server knows those. */
export function withQueued(stats: ProgressStats, queued: Workout[]): ProgressStats {
  if (queued.length === 0) return stats
  const known = new Map(stats.exercises.map((e) => [e.id, e]))
  const added = queued.map((w): ProgressSession => ({
    id: w.id,
    name: w.name,
    started_at: w.started_at,
    day: workoutDay(w),
    duration_seconds: w.duration,
    exercises: (w.exercises ?? []).flatMap((ex) => {
      const sets = (ex.sets ?? []).filter((s) => !s.is_warmup).length
      if (sets === 0) return []
      if (!known.has(ex.exercise_id)) {
        known.set(ex.exercise_id, {
          id: ex.exercise_id,
          name: ex.exercise?.name ?? '',
          muscle_group: ex.exercise?.muscle_group ?? 'other',
          tracking_type: trackingTypeOf(ex.exercise),
        })
      }
      return [{ exercise_id: ex.exercise_id, sets, volume_lbs: exerciseVolume(ex.sets) }]
    }),
  }))
  return {
    sessions: [...stats.sessions, ...added].sort((a, b) => a.day.localeCompare(b.day)),
    exercises: [...known.values()],
  }
}

const sessionValue = (s: ProgressSession, metric: ProgressMetric): number => {
  if (metric === 'workouts') return 1
  if (metric === 'minutes') return s.duration_seconds / 60
  return s.exercises.reduce((n, e) => n + (metric === 'sets' ? e.sets : e.volume_lbs), 0)
}
export const sumSessions = (sessions: ProgressSession[], metric: ProgressMetric): number =>
  sessions.reduce((n, s) => n + sessionValue(s, metric), 0)

// ── Periods ─────────────────────────────────────────────────────────────────

const monthOf = (day: string) => `${day.slice(0, 7)}-01`
// `n` calendar months on, keeping the day number: only ever compared with, so Feb 30 is fine.
const addMonths = (day: string, n: number): string => {
  const months = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + n
  return `${String(Math.floor(months / 12)).padStart(4, '0')}-${String((months % 12) + 1).padStart(2, '0')}${day.slice(7)}`
}

const WEEKS: Partial<Record<ProgressRange, number>> = { '4w': 4, '3m': 13 }
// "All" is weeks while they fit the chart, then months, then years.
const ALL_MIN_WEEKS = 4
const ALL_MAX_WEEKS = 13
const ALL_MAX_MONTHS = 24

export type BucketSize = 'week' | 'month' | 'year'
export interface ProgressPeriod {
  size: BucketSize
  /** First day of each bar, oldest first; the last one holds today. */
  starts: string[]
}

export function progressPeriod(range: ProgressRange, today: string, firstDay?: string): ProgressPeriod {
  const weeks = (n: number): ProgressPeriod => {
    const last = weekStartOf(today)
    return { size: 'week', starts: Array.from({ length: n }, (_, i) => addDays(last, (i - n + 1) * 7)) }
  }
  const months = (n: number): ProgressPeriod => {
    const last = monthOf(today)
    return { size: 'month', starts: Array.from({ length: n }, (_, i) => addMonths(last, i - n + 1)) }
  }
  const fixed = WEEKS[range]
  if (fixed) return weeks(fixed)
  if (range === '1y') return months(12)
  const first = firstDay && firstDay < today ? firstDay : today
  for (let n = ALL_MIN_WEEKS; n <= ALL_MAX_WEEKS; n++) if (weeks(n).starts[0] <= first) return weeks(n)
  for (let n = 4; n <= ALL_MAX_MONTHS; n++) if (months(n).starts[0] <= first) return months(n)
  const from = Number(first.slice(0, 4))
  return { size: 'year', starts: Array.from({ length: Number(today.slice(0, 4)) - from + 1 }, (_, i) => `${from + i}-01-01`) }
}

export const inPeriod = (sessions: ProgressSession[], period: ProgressPeriod): ProgressSession[] =>
  sessions.filter((s) => s.day >= period.starts[0])

/** One value per bar of the period. */
export function bucketValues(sessions: ProgressSession[], period: ProgressPeriod, metric: ProgressMetric): number[] {
  const out = period.starts.map(() => 0)
  for (const s of sessions) {
    const i = period.starts.filter((start) => start <= s.day).length - 1
    if (i >= 0) out[i] += sessionValue(s, metric)
  }
  return out
}

/** The same stretch just before the period, cut at the same point so a period under way is not held against a finished one. */
export function sessionsBefore(sessions: ProgressSession[], range: ProgressRange, period: ProgressPeriod, today: string): ProgressSession[] {
  if (range === 'all') return []
  const back = (day: string) => (period.size === 'week' ? addDays(day, -7 * period.starts.length) : addMonths(day, -period.starts.length))
  const from = back(period.starts[0])
  const to = back(today)
  return sessions.filter((s) => s.day >= from && s.day <= to)
}

// ── What is trained most ────────────────────────────────────────────────────

export interface Share { key: string; sets: number }
const byKey = (exercises: ProgressExercise[]) => new Map(exercises.map((e) => [e.id, e]))
const ranked = (sets: Map<string, number>): Share[] =>
  [...sets].map(([key, n]) => ({ key, sets: n })).sort((a, b) => b.sets - a.sets || a.key.localeCompare(b.key))

/** Working sets per muscle region, most first. A run is cardio, not work for its muscle (muscleBalanceSets). */
export function regionShares(stats: ProgressStats, sessions: ProgressSession[]): Share[] {
  const info = byKey(stats.exercises)
  const sets = new Map<string, number>()
  for (const s of sessions) {
    for (const e of s.exercises) {
      const ex = info.get(e.exercise_id)
      if (trackingTypeOf(ex) === 'distance_time') continue
      const region = muscleRegion(ex?.muscle_group ?? '')
      sets.set(region, (sets.get(region) ?? 0) + e.sets)
    }
  }
  return ranked(sets)
}

/** Working sets per exercise, most first; `key` is the exercise's id. */
export function exerciseShares(sessions: ProgressSession[]): Share[] {
  const sets = new Map<string, number>()
  for (const s of sessions) for (const e of s.exercises) sets.set(String(e.exercise_id), (sets.get(String(e.exercise_id)) ?? 0) + e.sets)
  return ranked(sets)
}

// ── Ranks ───────────────────────────────────────────────────────────────────
// A muscle's rank is the working sets it has had since the first workout, and nothing else: it is
// the person's own work added up, never a place among other people. At ten sets a week, Bronze
// takes about three weeks and Diamond close to two years.
export const MUSCLE_RANKS = [
  { id: 'iron', from: 1 },
  { id: 'bronze', from: 25 },
  { id: 'silver', from: 75 },
  { id: 'gold', from: 200 },
  { id: 'platinum', from: 450 },
  { id: 'diamond', from: 900 },
] as const
export type MuscleRankId = (typeof MUSCLE_RANKS)[number]['id']

export interface MuscleRank {
  region: string
  sets: number
  rank: MuscleRankId
  /** Null at the top rank. */
  next: { rank: MuscleRankId; missing: number } | null
  /** 0..1 of the way from this rank to the next; 1 at the top. */
  progress: number
}

export function muscleRanks(stats: ProgressStats): MuscleRank[] {
  return regionShares(stats, stats.sessions)
    .filter((s) => (BODY_REGIONS as readonly string[]).includes(s.key))
    .map(({ key, sets }) => {
      const at = MUSCLE_RANKS.filter((r) => sets >= r.from).length - 1
      const rank = MUSCLE_RANKS[at]
      const next = MUSCLE_RANKS[at + 1]
      return {
        region: key,
        sets,
        rank: rank.id,
        next: next ? { rank: next.id, missing: next.from - sets } : null,
        progress: next ? (sets - rank.from) / (next.from - rank.from) : 1,
      }
    })
}

// ── Timeline ────────────────────────────────────────────────────────────────

const isMilestone = (n: number) => n === 1 || n === 10 || n === 25 || n === 50 || (n > 0 && n % 100 === 0)

/** The workout numbers worth marking (1, 10, 25, 50, then each hundred), by position in the whole history. */
export function milestoneOf(all: ProgressSession[], session: ProgressSession): number | null {
  const n = all.indexOf(session) + 1
  return isMilestone(n) ? n : null
}
