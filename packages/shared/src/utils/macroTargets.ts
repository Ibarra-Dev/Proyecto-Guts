// Daily calorie and macro targets estimated from a person's body and week.
//
// Resting energy is Mifflin-St Jeor; protein sits inside the 1.4-2.0 g/kg/day the ISSN position
// stand gives for people who train. The activity factors and goal adjustments are the usual
// starting conventions, not measurements, so the screen calls the result an estimate.

export type BodySex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high'
export type NutritionGoal = 'lose' | 'maintain' | 'gain'

export interface MacroInput {
  sex: BodySex
  age: number
  heightCm: number
  weightKg: number
  activity: ActivityLevel
  goal: NutritionGoal
}

export interface MacroTargets {
  calorie_target: number
  protein_target: number
  carb_target: number
  fat_target: number
}

const ACTIVITY: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }
const GOAL: Record<NutritionGoal, number> = { lose: 0.85, maintain: 1, gain: 1.1 }
const PROTEIN_PER_KG: Record<NutritionGoal, number> = { lose: 2, maintain: 1.6, gain: 1.8 }
const FAT_SHARE = 0.25
// Protein follows body weight only up to this BMI: past it the extra weight is not muscle to feed.
const PROTEIN_BMI_CAP = 30

// Adults only: the equation was fitted on adults, and a minor should not be handed a deficit.
export const MACRO_LIMITS = {
  age: { min: 18, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 35, max: 300 },
} as const

export type MacroField = keyof typeof MACRO_LIMITS

export const inMacroRange = (field: MacroField, value: number): boolean =>
  Number.isFinite(value) && value >= MACRO_LIMITS[field].min && value <= MACRO_LIMITS[field].max

export const restingCalories = ({ sex, age, heightCm, weightKg }: Pick<MacroInput, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number =>
  10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)

// Null when a figure is outside MACRO_LIMITS, so no caller can save targets built on a typo.
export function macroTargets(input: MacroInput): MacroTargets | null {
  if (!(Object.keys(MACRO_LIMITS) as MacroField[]).every((f) => inMacroRange(f, input[f]))) return null
  const resting = restingCalories(input)
  // Never under what the body spends at rest, whatever the goal asks for.
  const calories = Math.round(Math.max(resting, resting * ACTIVITY[input.activity] * GOAL[input.goal]) / 10) * 10
  const proteinWeight = Math.min(input.weightKg, PROTEIN_BMI_CAP * (input.heightCm / 100) ** 2)
  const protein = Math.round(proteinWeight * PROTEIN_PER_KG[input.goal])
  const fat = Math.round((calories * FAT_SHARE) / 9)
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))
  return { calorie_target: calories, protein_target: protein, carb_target: carbs, fat_target: fat }
}
