import type { ProgressSession, ProgressStats, Workout } from '../types'
import {
  bucketValues, exerciseShares, inPeriod, milestoneOf, muscleRanks, progressPeriod, regionShares, sessionsBefore, sumSessions, withQueued,
} from './progressStats'

const TODAY = '2026-12-23' // a Wednesday
const session = (day: string, ...sets: [exercise: number, sets: number, volume?: number][]): ProgressSession => ({
  id: 1, name: 'w', started_at: `${day}T18:00:00Z`, day, duration_seconds: 1800,
  exercises: sets.map(([exercise_id, n, volume_lbs = 0]) => ({ exercise_id, sets: n, volume_lbs })),
})
const EXERCISES = [
  { id: 1, name: 'Bench', muscle_group: 'chest', tracking_type: 'weight_reps' },
  { id: 2, name: 'Pulldown', muscle_group: 'lats', tracking_type: 'weight_reps' },
  { id: 3, name: 'Row', muscle_group: 'middle-back', tracking_type: 'weight_reps' },
  { id: 4, name: 'Run', muscle_group: 'quadriceps', tracking_type: 'distance_time' },
]
const stats = (...sessions: ProgressSession[]): ProgressStats => ({ sessions, exercises: EXERCISES })

describe('progressPeriod', () => {
  it('is whole weeks from Monday, the last holding today', () => {
    expect(progressPeriod('4w', TODAY)).toEqual({ size: 'week', starts: ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'] })
    expect(progressPeriod('3m', TODAY).starts).toHaveLength(13)
  })
  it('is twelve months across a new year', () => {
    const { starts } = progressPeriod('1y', '2026-02-28')
    expect([starts[0], starts[9], starts[10], starts[11]]).toEqual(['2025-03-01', '2025-12-01', '2026-01-01', '2026-02-01'])
  })
  it('grows with the history when it is all of it', () => {
    expect(progressPeriod('all', TODAY, '2026-12-22').starts).toHaveLength(4)
    expect(progressPeriod('all', TODAY, '2026-11-02')).toMatchObject({ size: 'week', starts: expect.arrayContaining(['2026-11-02']) })
    expect(progressPeriod('all', TODAY, '2026-03-15')).toMatchObject({ size: 'month' })
    expect(progressPeriod('all', TODAY, '2026-03-15').starts[0]).toBe('2026-03-01')
    expect(progressPeriod('all', TODAY, '2023-05-01')).toEqual({ size: 'year', starts: ['2023-01-01', '2024-01-01', '2025-01-01', '2026-01-01'] })
  })
})

describe('the sums', () => {
  const all = [session('2026-11-20', [1, 9, 900]), session('2026-11-29', [1, 1, 100]), session('2026-12-20', [1, 3, 300]), session('2026-12-21', [2, 2, 50]), session('2026-12-23', [1, 1, 10])]
  const period = progressPeriod('4w', TODAY)
  it('puts each workout in its own week and leaves older ones out', () => {
    expect(bucketValues(all, period, 'volume')).toEqual([0, 0, 300, 60])
    expect(bucketValues(all, period, 'workouts')).toEqual([0, 0, 1, 2])
    expect(sumSessions(inPeriod(all, period), 'sets')).toBe(6)
    expect(sumSessions(inPeriod(all, period), 'minutes')).toBe(90)
  })
  it('compares with the stretch before, cut at the same weekday', () => {
    // Four weeks before today is Nov 25: the workout of the 29th is past that point.
    expect(sessionsBefore(all, '4w', period, TODAY).map((s) => s.day)).toEqual(['2026-11-20'])
    expect(sessionsBefore(all, 'all', progressPeriod('all', TODAY, all[0].day), TODAY)).toEqual([])
  })
})

describe('what is trained most', () => {
  it('joins the two backs, leaves cardio out of the muscles and keeps it in the exercises', () => {
    const s = stats(session(TODAY, [1, 3], [2, 2], [3, 2], [4, 9]))
    expect(regionShares(s, s.sessions)).toEqual([{ key: 'back', sets: 4 }, { key: 'chest', sets: 3 }])
    expect(exerciseShares(s.sessions)[0]).toEqual({ key: '4', sets: 9 })
  })
})

describe('muscleRanks', () => {
  const chest = (sets: number) => muscleRanks(stats(session(TODAY, [1, sets])))[0]
  it('starts at iron with the first set and says what is missing', () => {
    expect(chest(1)).toEqual({ region: 'chest', sets: 1, rank: 'iron', next: { rank: 'bronze', missing: 24 }, progress: 0 })
    expect(chest(24).rank).toBe('iron')
    expect(chest(25).rank).toBe('bronze')
    expect(chest(50)).toMatchObject({ rank: 'bronze', progress: 0.5 })
  })
  it('ends at diamond', () => {
    expect(chest(5000)).toMatchObject({ rank: 'diamond', next: null, progress: 1 })
  })
  it('is empty with nothing trained', () => expect(muscleRanks(stats())).toEqual([]))
})

describe('withQueued', () => {
  const workout = {
    id: -1, name: 'Queued', started_at: '2026-12-22T18:00:00Z', tz_offset_minutes: 0, duration: 600,
    exercises: [{
      exercise_id: 9, exercise: { name: 'Curl', muscle_group: 'biceps' },
      sets: [{ reps: 10, weight: 10, is_warmup: true }, { reps: 10, weight: 20, drops: [{ reps: 5, weight: 10 }] }],
    }],
  } as unknown as Workout
  it('counts a workout still on the phone, in its place, without its warm-ups', () => {
    const s = withQueued(stats(session('2026-12-20', [1, 1]), session('2026-12-23', [1, 1])), [workout])
    expect(s.sessions.map((x) => x.day)).toEqual(['2026-12-20', '2026-12-22', '2026-12-23'])
    expect(s.sessions[1].exercises).toEqual([{ exercise_id: 9, sets: 1, volume_lbs: 250 }])
    expect(regionShares(s, [s.sessions[1]])).toEqual([{ key: 'biceps', sets: 1 }])
  })
})

it('marks the first workout and the round ones', () => {
  const all = Array.from({ length: 200 }, () => session(TODAY))
  expect(all.flatMap((s) => milestoneOf(all, s) ?? [])).toEqual([1, 10, 25, 50, 100, 200])
})
