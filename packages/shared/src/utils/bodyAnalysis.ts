import type { BodyMeasurement, BodyPhase, BodyProfile, BodySize, WeightLog } from '../types'
import { addDays, daysBetween, entryDay } from './dateUtils'
import { MACRO_LIMITS, inMacroRange, macroTargets, restingCalories, type NutritionGoal } from './macroTargets'
import { lbsToDisplay } from './weight'

// What a person's weight, height and tape measurements say about their calories, their body fat and
// how their bulk or cut is going. docs/guides/body-analysis.md has the sources and the limits.

/** What each measurement may be, in centimetres. The server refuses the same (models/body.go). */
export const BODY_SIZE_LIMITS: Record<BodySize, { min: number; max: number }> = {
  waist_cm: { min: 40, max: 250 },
  neck_cm: { min: 20, max: 80 },
  hip_cm: { min: 50, max: 250 },
  arm_cm: { min: 12, max: 80 },
  chest_cm: { min: 50, max: 220 },
  thigh_cm: { min: 25, max: 130 },
}

export const PHASE_GOAL: Record<BodyPhase, NutritionGoal> = { cut: 'lose', maintain: 'maintain', bulk: 'gain' }

export const profileReady = (p: BodyProfile | null | undefined): p is BodyProfile => !!p && p.height_cm > 0 && !!p.sex && !!p.phase

export const profileAge = (p: Pick<BodyProfile, 'birth_year'>, today: string): number => Number(today.slice(0, 4)) - p.birth_year
export const birthYearFor = (age: number, today: string): number => Number(today.slice(0, 4)) - age

const kg = (lbs: number) => lbsToDisplay(lbs, 'kg')

const UNDERWEIGHT_BMI = 18.5
const isUnderweight = (p: BodyProfile, weightLbs: number) => kg(weightLbs) / (p.height_cm / 100) ** 2 < UNDERWEIGHT_BMI

export interface BodyCalories {
  /** Null for someone already underweight: there is no deficit to suggest. */
  cut: number | null
  maintain: number
  bulk: number
  /** Grams a day for the phase the person is in. */
  protein: number
  /** What the body spends at rest, the floor for any cut. */
  resting: number
}

/** The same figures the target calculator gives, for the three phases at once. */
export function bodyCalories(profile: BodyProfile, weightLbs: number, today: string): BodyCalories | null {
  const body = { sex: profile.sex, age: profileAge(profile, today), heightCm: profile.height_cm, weightKg: kg(weightLbs), activity: profile.activity }
  const of = (phase: BodyPhase) => macroTargets({ ...body, goal: PHASE_GOAL[phase] })
  const [cut, maintain, bulk, now] = [of('cut'), of('maintain'), of('bulk'), of(profile.phase)]
  if (!cut || !maintain || !bulk || !now) return null
  return {
    cut: isUnderweight(profile, weightLbs) ? null : cut.calorie_target,
    maintain: maintain.calorie_target,
    bulk: bulk.calorie_target,
    protein: now.protein_target,
    resting: Math.round(restingCalories(body) / 10) * 10,
  }
}

/** Newest first, as the server lists them. */
const newestFirst = (list: readonly BodyMeasurement[]) => [...list].sort((a, b) => (a.logged_on < b.logged_on ? 1 : -1))

/** The last time each size was taken: a person need not measure all of them every time. */
export function latestSizes(list: readonly BodyMeasurement[]): Partial<Record<BodySize, number>> {
  const out: Partial<Record<BodySize, number>> = {}
  for (const m of newestFirst(list)) {
    for (const size of Object.keys(BODY_SIZE_LIMITS) as BodySize[]) {
      const v = m[size]
      if (out[size] === undefined && v != null) out[size] = v
    }
  }
  return out
}

/** Either side of an estimate. The tape is off by 3 to 4 points against DXA, sometimes more. */
export const BODY_FAT_MARGIN = 4

export interface BodyFat {
  percent: number
  low: number
  high: number
  /** navy: neck and waist (and hips for a woman). waist: waist and height alone, the rougher one. */
  method: 'navy' | 'waist'
}

export function bodyFat(profile: Pick<BodyProfile, 'sex' | 'height_cm'>, sizes: Partial<Record<BodySize, number>>): BodyFat | null {
  const { waist_cm: waist, neck_cm: neck, hip_cm: hip } = sizes
  if (!waist) return null
  const male = profile.sex === 'male'
  const girth = male ? waist - (neck ?? 0) : waist + (hip ?? 0) - (neck ?? 0)
  const navy = !!neck && (male || !!hip) && girth > 0
  // Hodgdon and Beckett (US Navy), constants for centimetres; Woolcott and Bergman's RFM without a neck.
  const percent = !navy
    ? (male ? 64 : 76) - 20 * (profile.height_cm / waist)
    : male
      ? 86.01 * Math.log10(girth) - 70.041 * Math.log10(profile.height_cm) + 30.3
      : 163.205 * Math.log10(girth) - 97.684 * Math.log10(profile.height_cm) - 104.912
  // Outside what a living adult has, one of the figures is a slip of the tape or the finger.
  if (!(percent >= 3 && percent <= 65)) return null
  const p = Math.round(percent)
  return { percent: p, low: Math.max(3, p - BODY_FAT_MARGIN), high: p + BODY_FAT_MARGIN, method: navy ? 'navy' : 'waist' }
}

const RATE_WINDOW = 28
const WAIST_WINDOW = 84
/** Less than two weeks is mostly water and what was eaten the day before. */
export const MIN_DAYS = 14
export const MIN_WEIGH_INS = 4
/** Under this a waist has not moved: measuring it twice is already off by about as much. */
export const WAIST_NOISE_CM = 1
// Losing 0.85% of body weight takes about 1 cm off the waist (Lean, Han and Seidell), when nearly all
// of it is fat. A waist that grows at that pace while bulking is growing on fat.
const PCT_PER_WAIST_CM = 0.85
const MOSTLY_FAT = 0.8

/** The weekly pace each phase aims for, as a share of body weight. */
export const PHASE_PACE: Record<BodyPhase, { min: number; max: number }> = {
  cut: { min: -1, max: -0.5 },
  maintain: { min: -0.25, max: 0.25 },
  bulk: { min: 0.25, max: 0.5 },
}
// A trend read off a scale is not exact: a pace this close to the range is in it.
const SLACK = 0.1

const PHASE_VERDICTS = {
  cut: ['cutUnderweight', 'cutFast', 'cutMuscle', 'cutGood', 'cutRecomp', 'cutSlow', 'cutGaining'],
  maintain: ['maintainRecomp', 'maintainFat', 'maintainGood', 'maintainUp', 'maintainDown'],
  bulk: ['bulkFat', 'bulkFast', 'bulkSlow', 'bulkLosing', 'bulkGood'],
} as const
export type PhaseVerdict = (typeof PHASE_VERDICTS)[BodyPhase][number]
const GOOD: readonly PhaseVerdict[] = ['cutGood', 'cutRecomp', 'maintainRecomp', 'maintainGood', 'bulkGood']

export interface PhaseReview {
  verdict: PhaseVerdict | null
  good: boolean
  /** With no verdict yet: what is still missing. */
  missing: { days: number; weighIns: number } | null
  /** Percent of body weight a week; null without enough weigh-ins. */
  rate: number | null
  /** The same pace in pounds a week. */
  rateLbs: number | null
  /** Centimetres between the first and last time it was taken in this phase; null when it was not taken twice, two weeks apart. */
  waist: number | null
  arm: number | null
  /** Calories a day to add or take away to be back on pace; 0 when the advice is not about calories. */
  adjust: number
}

interface Trend { rate: number; lbs: number; days: number; count: number }

// A straight line through the weigh-ins, so one heavy morning does not decide it.
function weightTrend(logs: readonly WeightLog[], from: string, to: string): Trend {
  const points = logs.map((l) => ({ day: entryDay(l), y: l.weight })).filter((p) => p.day >= from && p.day <= to && p.y > 0)
  const first = points.reduce((a, p) => (p.day < a ? p.day : a), to)
  const last = points.reduce((a, p) => (p.day > a ? p.day : a), from)
  const n = points.length
  if (n < 2 || first >= last) return { rate: 0, lbs: 0, days: 0, count: n }
  const xs = points.map((p) => daysBetween(first, p.day))
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = points.reduce((a, p) => a + p.y, 0) / n
  const slope = points.reduce((a, p, i) => a + (xs[i] - mx) * (p.y - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0)
  return { rate: (slope * 7 * 100) / my, lbs: slope * 7, days: daysBetween(first, last), count: n }
}

const enough = (t: Trend) => t.count >= MIN_WEIGH_INS && t.days >= MIN_DAYS

// The change in one size over the phase, with the days it was measured on.
function sizeChange(list: readonly BodyMeasurement[], size: BodySize, from: string, today: string) {
  const taken = newestFirst(list).filter((m) => m[size] != null && m.logged_on >= from && m.logged_on <= today)
  const last = taken[0]
  const first = taken[taken.length - 1]
  // A last measurement from long ago says nothing about how it is going now.
  if (!last || daysBetween(first.logged_on, last.logged_on) < MIN_DAYS || daysBetween(last.logged_on, today) > RATE_WINDOW) return null
  return { cm: Math.round((last[size]! - first[size]!) * 10) / 10, from: first.logged_on, to: last.logged_on }
}

const later = (a: string, b: string) => (a > b ? a : b)

// 7700 kcal to a kilogram of body fat, the usual rule of thumb, kept to steps a person can follow.
function adjustment(phase: BodyPhase, rate: number, weightLbs: number): number {
  const { min, max } = PHASE_PACE[phase]
  const kcal = (((min + max) / 2 - rate) / 100) * kg(weightLbs) * (7700 / 7)
  const size = Math.min(300, Math.max(100, Math.round(Math.abs(kcal) / 50) * 50))
  return kcal < 0 ? -size : size
}

function judge(phase: BodyPhase, rate: number, waist: number | null, weightWithWaist: number | null): PhaseVerdict {
  const { min, max } = PHASE_PACE[phase]
  const slimmer = waist !== null && waist <= -WAIST_NOISE_CM
  const wider = waist !== null && waist >= WAIST_NOISE_CM
  if (phase === 'cut') {
    if (rate < min - SLACK) return 'cutFast'
    if (rate <= max + SLACK) {
      // Two percent lighter should already show on the waist.
      return waist !== null && !slimmer && weightWithWaist !== null && weightWithWaist <= -2 ? 'cutMuscle' : 'cutGood'
    }
    if (slimmer && rate <= PHASE_PACE.maintain.max) return 'cutRecomp'
    return rate > SLACK ? 'cutGaining' : 'cutSlow'
  }
  if (phase === 'bulk') {
    if (wider && weightWithWaist !== null && waist! * PCT_PER_WAIST_CM >= MOSTLY_FAT * weightWithWaist) return 'bulkFat'
    if (rate > max + SLACK) return 'bulkFast'
    if (rate < -SLACK) return 'bulkLosing'
    return rate < min - SLACK ? 'bulkSlow' : 'bulkGood'
  }
  if (rate > max) return 'maintainUp'
  if (rate < min) return 'maintainDown'
  return slimmer ? 'maintainRecomp' : wider ? 'maintainFat' : 'maintainGood'
}

/** How the phase the person is in is going, from what was logged since it began. */
export function reviewPhase({ profile, logs, measurements, today }: {
  profile: BodyProfile
  logs: readonly WeightLog[]
  measurements: readonly BodyMeasurement[]
  today: string
}): PhaseReview {
  const { phase, phase_since: since } = profile
  const trend = weightTrend(logs, later(since, addDays(today, -RATE_WINDOW)), today)
  const waistFrom = later(since, addDays(today, -WAIST_WINDOW))
  const waist = sizeChange(measurements, 'waist_cm', waistFrom, today)
  const arm = sizeChange(measurements, 'arm_cm', waistFrom, today)
  const known = enough(trend)
  const review: PhaseReview = {
    verdict: null, good: false, missing: null, adjust: 0,
    rate: known ? trend.rate : null, rateLbs: known ? trend.lbs : null, waist: waist?.cm ?? null, arm: arm?.cm ?? null,
  }
  const latest = logs.reduce<WeightLog | null>((a, l) => (!a || entryDay(l) > entryDay(a) ? l : a), null)
  if (phase === 'cut' && latest && isUnderweight(profile, latest.weight)) return { ...review, verdict: 'cutUnderweight' }
  if (!known) {
    return { ...review, missing: { days: Math.max(0, MIN_DAYS - trend.days), weighIns: Math.max(0, MIN_WEIGH_INS - trend.count) } }
  }
  // The weight over the days the waist covers, so the two are compared like for like.
  const over = waist ? weightTrend(logs, waist.from, waist.to) : null
  const verdict = judge(phase, trend.rate, waist?.cm ?? null, over && enough(over) ? (over.rate * daysBetween(waist!.from, waist!.to)) / 7 : null)
  const aboutCalories = !GOOD.includes(verdict) && verdict !== 'cutMuscle' && verdict !== 'maintainFat' && verdict !== 'bulkFat'
  const adjust = aboutCalories ? adjustment(phase, trend.rate, latest!.weight) : verdict === 'bulkFat' && trend.rate > PHASE_PACE.bulk.min ? -100 : 0
  return { ...review, verdict, good: GOOD.includes(verdict), adjust }
}

/** Whether these figures can be estimated from at all: adults, and nothing mistyped. */
export const bodyFiguresError = (field: 'age' | 'heightCm', value: number): 'adults' | 'range' | null =>
  inMacroRange(field, value) ? null : field === 'age' && value < MACRO_LIMITS.age.min ? 'adults' : 'range'
