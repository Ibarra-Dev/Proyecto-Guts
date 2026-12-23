import { i18n } from '../i18n'
import type { ActiveSessionExercise, Program, ProgramDay, Set as WorkoutSet } from '../types'
import { createMemoryStorage } from '../testing/memoryStorage'
import { createWorkoutSession, WORKOUT_SESSION_KEY } from '../stores/workoutSession'
import { MAX_SET_DROPS, addDrop, canAddDrop, editDrop, filledDrops, removeDrop } from './drops'
import { formatSets } from './exerciseProgress'
import { finishSummary } from './finishSummary'
import { activeSessionExercisesForDay } from './programUtils'
import { formatSet, formatTarget, summarizeSets } from './trackingType'
import { calcVolume, countWorkingSets } from './workout'
import { convertFormSet } from './workoutSets'

const t = (k: string, o?: Record<string, unknown>) => (k === 'common.count.reps' ? `${o?.count} reps` : k)
const opts = { unit: 'lb', t }
const drops = [{ reps: 10, weight: 80 }, { reps: 8, weight: 60 }]
const set: WorkoutSet = { set_number: 1, reps: 12, weight: 100, drops }

beforeEach(async () => { await i18n.changeLanguage('en') })

it('adds, edits and removes without touching the list it was given', () => {
  expect(addDrop(undefined)).toEqual([{ reps: 0, weight: 0 }])
  expect(editDrop(drops, 1, { reps: 9 })).toEqual([drops[0], { reps: 9, weight: 60 }])
  expect(removeDrop(drops, 0)).toEqual([drops[1]])
  expect(drops).toHaveLength(2)
  const full = Array.from({ length: MAX_SET_DROPS }, () => drops[0])
  expect(canAddDrop(full)).toBe(false)
  expect(addDrop(full)).toBe(full)
})

it('drops only the rows left empty', () => {
  expect(filledDrops([{ reps: 0, weight: 0 }, { reps: 5, weight: 0 }, { reps: 0, weight: 40 }])).toEqual([{ reps: 5, weight: 0 }, { reps: 0, weight: 40 }])
  expect(filledDrops(undefined)).toEqual([])
})

it('adds volume and no set; a warm-up\'s drops add nothing', () => {
  const w = (s: WorkoutSet) => ({ exercises: [{ exercise_id: 1, exercise: {} as never, sets: [s] }] })
  expect(calcVolume(w(set))).toBe(1200 + 800 + 480)
  expect(countWorkingSets(w(set))).toBe(1)
  expect(calcVolume(w({ ...set, is_warmup: true }))).toBe(0)
})

it('reads after its set, except in a one-line summary', () => {
  expect(formatSet(set, opts)).toBe('100 lb × 12 → 80 lb × 10 → 60 lb × 8')
  expect(formatSet({ reps: 12, drops: [{ reps: 6, weight: 0 }] }, opts)).toBe('12 reps → 6 reps')
  expect(formatTarget({ target_reps: 12, target_weight: 100, drops: [drops[0]] }, opts)).toBe('100 lb × 12 → 80 lb × 10')
  expect(summarizeSets([set], 'weight_reps', opts)).toBe('100 lb × 12')
  expect(formatSets([{ ...set }, { reps: 5, weight: 50 }], 'lbs', false)).toBe('100 × 12 → 80 × 10 → 60 × 8 · 50 × 5')
})

it('moves to another unit with its set, also when the set has no weight yet', () => {
  const kg = convertFormSet({ weight: 0, drops: [{ reps: 5, weight: 100 }] }, 'lbs', 'kg')
  expect(kg.drops![0]).toMatchObject({ weight: 45.4, origLbs: 100 })
})

describe('a running workout', () => {
  const day = {
    order_index: 0, is_rest_day: false,
    exercises: [{ exercise_id: 1, exercise: { id: 1, name: 'Leg Extension' }, sets: [{ id: 9, set_number: 1, target_reps: 12, target_weight: 100, drops: [drops[0]] }] }],
  } as unknown as Program['days'][number] as ProgramDay

  it('starts with the planned drops, keeps edits across a relaunch and saves the filled ones', async () => {
    const storage = createMemoryStorage()
    const store = createWorkoutSession(storage)
    store.getState().startSession('w', activeSessionExercisesForDay(day))
    const held = store.getState().session!.exercises[0].sets[0].drops
    expect(held).toEqual([drops[0]])
    store.getState().setDrops(0, 0, [...held!, drops[1], { reps: 0, weight: 0 }])
    store.getState().completeSet(0, 0)

    const relaunched = createWorkoutSession(createMemoryStorage({ [WORKOUT_SESSION_KEY]: (await storage.get(WORKOUT_SESSION_KEY))! }))
    await relaunched.getState().hydrate()
    expect(relaunched.getState().buildPayload().exercises[0].sets).toMatchObject([{ reps: 12, weight: 100, drops }])
    expect(finishSummary(relaunched.getState().session!.exercises as ActiveSessionExercise[], 'lbs', 60)).toMatchObject({ sets: 1, volume: 2480 })
  })

  it('a set added after a drop set starts without drops', () => {
    const store = createWorkoutSession(createMemoryStorage())
    store.getState().startSession('w', activeSessionExercisesForDay(day))
    store.getState().addSet(0)
    expect(store.getState().session!.exercises[0].sets[1].drops).toBeUndefined()
  })
})
