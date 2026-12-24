import type { BodyMeasurement, BodyPhase, BodyProfile, WeightLog } from '../types'
import { bodyCalories, bodyFat, latestSizes, reviewPhase } from './bodyAnalysis'
import { addDays } from './dateUtils'
import { macroTargets } from './macroTargets'

const TODAY = '2026-12-24'
const LBS = 2.20462
const man: BodyProfile = { height_cm: 175, sex: 'male', birth_year: 2001, activity: 'moderate', phase: 'bulk', phase_since: '2026-01-01' }

// A weigh-in every other day for `days`, ending today at `kg`, moving `pct` percent a week, with a
// scale that is off by up to 0.4 kg each morning.
const weighIns = (kg: number, pct: number, days = 56): WeightLog[] =>
  Array.from({ length: Math.floor(days / 2) + 1 }, (_, i) => {
    const ago = i * 2
    const logged_on = addDays(TODAY, -ago)
    return { id: i + 1, weight: (kg * (1 - (pct / 100) * (ago / 7)) + [0.4, -0.4, 0.2, -0.2][i % 4]) * LBS, logged_on, logged_at: `${logged_on}T08:00:00Z` }
  })
const tape = (ago: number, sizes: Partial<BodyMeasurement>): BodyMeasurement => ({ id: ago + 1, logged_on: addDays(TODAY, -ago), logged_at: '', ...sizes })
const waist = (from: number, to: number) => [tape(0, { waist_cm: to }), tape(42, { waist_cm: from })]
const review = (phase: BodyPhase, pct: number, measurements: BodyMeasurement[] = [], profile: Partial<BodyProfile> = {}, kg = 80) =>
  reviewPhase({ profile: { ...man, phase, ...profile }, logs: weighIns(kg, pct), measurements, today: TODAY })

describe('bodyCalories', () => {
  it('is what the target calculator says, for the three phases', () => {
    const of = (goal: 'lose' | 'maintain' | 'gain') => macroTargets({ sex: 'male', age: 25, heightCm: 175, weightKg: 75, activity: 'moderate', goal })!
    const c = bodyCalories(man, 75 * LBS, TODAY)!
    expect(c).toMatchObject({ cut: of('lose').calorie_target, maintain: 2670, bulk: of('gain').calorie_target, protein: of('gain').protein_target, resting: 1720 })
  })
  it('offers no cut to someone underweight, and nothing at all to a minor', () => {
    expect(bodyCalories(man, 55 * LBS, TODAY)!.cut).toBeNull()
    expect(bodyCalories({ ...man, birth_year: 2012 }, 75 * LBS, TODAY)).toBeNull()
  })
})

describe('bodyFat', () => {
  it('is the Navy equation with a neck', () => {
    // The published equations are in inches; ours has its constants moved to centimetres.
    const log = (cm: number) => Math.log10(cm / 2.54)
    const him = 86.01 * log(85 - 38) - 70.041 * log(178) + 36.76
    const her = 163.205 * log(70 + 97 - 32) - 97.684 * log(165) - 78.387
    expect(Math.round(him)).toBe(16)
    expect(bodyFat({ sex: 'male', height_cm: 178 }, { waist_cm: 85, neck_cm: 38 })).toEqual({ percent: 16, low: 12, high: 20, method: 'navy' })
    expect(bodyFat({ sex: 'female', height_cm: 165 }, { waist_cm: 70, hip_cm: 97, neck_cm: 32 })).toMatchObject({ percent: Math.round(her), method: 'navy' })
  })
  it('falls back to waist and height, for a woman without hips too', () => {
    expect(bodyFat({ sex: 'male', height_cm: 178 }, { waist_cm: 85 })).toMatchObject({ percent: 22, method: 'waist' })
    expect(bodyFat({ sex: 'female', height_cm: 165 }, { waist_cm: 70, neck_cm: 32 })).toMatchObject({ percent: 29, method: 'waist' })
  })
  it('says nothing without a waist or from a slip', () => {
    expect(bodyFat(man, { neck_cm: 38 })).toBeNull()
    expect(bodyFat(man, { waist_cm: 41, neck_cm: 40 })).toBeNull()
  })
})

it('latestSizes takes each size from the last time it was measured', () => {
  expect(latestSizes([tape(30, { waist_cm: 90, neck_cm: 39 }), tape(0, { waist_cm: 88, neck_cm: null })])).toEqual({ waist_cm: 88, neck_cm: 39 })
})

describe('reviewPhase', () => {
  it('reads the pace through a noisy scale', () => {
    expect(review('bulk', 0.4).rate).toBeCloseTo(0.4, 1)
    expect(review('cut', -0.8).rate).toBeCloseTo(-0.8, 1)
  })

  const cases: [BodyPhase, number, [number, number] | null, string, boolean][] = [
    // 0.4% a week for six weeks is 2.4% heavier; about 2.8 cm of waist would be all fat.
    ['bulk', 0.4, null, 'bulkGood', true],
    ['bulk', 0.4, [80, 80.5], 'bulkGood', true],
    ['bulk', 0.4, [80, 81.5], 'bulkGood', true],
    ['bulk', 0.4, [80, 83], 'bulkFat', false],
    ['bulk', 1, [80, 81.5], 'bulkFast', false],
    ['bulk', 1, [80, 87], 'bulkFat', false],
    ['bulk', 0, null, 'bulkSlow', false],
    ['bulk', 0, [80, 82], 'bulkFat', false],
    ['bulk', -0.4, null, 'bulkLosing', false],
    ['cut', -0.7, null, 'cutGood', true],
    ['cut', -0.7, [90, 86], 'cutGood', true],
    ['cut', -0.7, [90, 90], 'cutMuscle', false],
    ['cut', -1.6, [90, 86], 'cutFast', false],
    ['cut', -0.1, null, 'cutSlow', false],
    ['cut', -0.1, [90, 87], 'cutRecomp', true],
    ['cut', 0.4, null, 'cutGaining', false],
    ['maintain', 0, null, 'maintainGood', true],
    ['maintain', 0, [90, 87], 'maintainRecomp', true],
    ['maintain', 0, [90, 92], 'maintainFat', false],
    ['maintain', 0.6, null, 'maintainUp', false],
    ['maintain', -0.6, null, 'maintainDown', false],
  ]
  it.each(cases)('%s at %s%% a week, waist %j: %s', (phase, pct, w, verdict, good) => {
    expect(review(phase, pct, w ? waist(...w) : [])).toMatchObject({ verdict, good })
  })

  it('moves calories toward the pace, in steps a person can follow', () => {
    expect(review('bulk', 0).adjust).toBe(300)
    expect(review('bulk', 1).adjust).toBe(-300)
    expect(review('cut', -0.35).adjust).toBeLessThan(0)
    expect(review('cut', -1.6).adjust).toBeGreaterThan(0)
    expect(review('bulk', 0.4).adjust).toBe(0)
    expect(review('cut', -0.7, waist(90, 90)).adjust).toBe(0)
  })

  it('does not tell someone underweight to keep cutting', () => {
    expect(review('cut', -0.7, [], {}, 55)).toMatchObject({ verdict: 'cutUnderweight', good: false, adjust: 0 })
  })

  it('looks only at this phase', () => {
    // Eight weeks of losing, but the bulk began five days ago.
    const r = review('bulk', -0.8, waist(90, 84), { phase_since: addDays(TODAY, -5) })
    expect(r).toMatchObject({ verdict: null, rate: null, waist: null })
    expect(r.missing).toEqual({ days: 10, weighIns: 1 })
  })

  it('says what is missing with nothing logged', () => {
    expect(reviewPhase({ profile: man, logs: [], measurements: [], today: TODAY })).toMatchObject({ verdict: null, missing: { days: 14, weighIns: 4 }, adjust: 0 })
  })

  it('leaves out a waist measured once, twice in a week, or long ago', () => {
    for (const list of [[tape(0, { waist_cm: 85 })], [tape(0, { waist_cm: 88 }), tape(7, { waist_cm: 80 })], [tape(40, { waist_cm: 88 }), tape(70, { waist_cm: 80 })]])
      expect(review('bulk', 0.4, list)).toMatchObject({ waist: null, verdict: 'bulkGood' })
  })
})
