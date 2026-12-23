import { inMacroRange, macroTargets, restingCalories, type MacroInput } from './macroTargets'

const man: MacroInput = { sex: 'male', age: 25, heightCm: 175, weightKg: 75, activity: 'moderate', goal: 'maintain' }

describe('restingCalories', () => {
  it('is Mifflin-St Jeor for each sex', () => {
    expect(restingCalories(man)).toBe(1723.75)
    expect(restingCalories({ ...man, sex: 'female' })).toBe(1557.75)
  })
})

describe('macroTargets', () => {
  it('gives whole-number targets a person can check by hand', () => {
    // 1723.75 x 1.55 = 2671.8; protein 75 x 1.6; fat a quarter of the calories; carbs the rest.
    expect(macroTargets(man)).toEqual({ calorie_target: 2670, protein_target: 120, carb_target: 381, fat_target: 74 })
  })

  it('orders the goals: losing under maintaining under gaining', () => {
    const kcal = (goal: MacroInput['goal']) => macroTargets({ ...man, goal })!.calorie_target
    expect(kcal('lose')).toBeLessThan(kcal('maintain'))
    expect(kcal('maintain')).toBeLessThan(kcal('gain'))
  })

  it('never goes under resting energy, even sedentary and losing', () => {
    const small: MacroInput = { ...man, sex: 'female', age: 60, heightCm: 150, weightKg: 45, activity: 'sedentary', goal: 'lose' }
    expect(macroTargets(small)!.calorie_target).toBeGreaterThanOrEqual(Math.round(restingCalories(small) / 10) * 10)
  })

  it('stops protein growing with weight past BMI 30', () => {
    const at = (weightKg: number) => macroTargets({ ...man, weightKg })!.protein_target
    expect(at(150)).toBe(at(200))
    expect(at(150)).toBe(147)
  })

  it('has macros that add up to the calories, across the whole range', () => {
    for (const goal of ['lose', 'maintain', 'gain'] as const)
      for (const activity of ['sedentary', 'light', 'moderate', 'high'] as const)
        for (const sex of ['male', 'female'] as const)
          for (const weightKg of [35, 60, 90, 140, 300])
            for (const heightCm of [120, 160, 200, 230])
              for (const age of [18, 50, 100]) {
                const m = macroTargets({ sex, age, heightCm, weightKg, activity, goal })!
                expect(Math.abs(m.protein_target * 4 + m.carb_target * 4 + m.fat_target * 9 - m.calorie_target)).toBeLessThanOrEqual(4)
              }
  })

  it('refuses a minor, a missing number and a typo', () => {
    expect(macroTargets({ ...man, age: 17 })).toBeNull()
    expect(macroTargets({ ...man, weightKg: NaN })).toBeNull()
    expect(macroTargets({ ...man, heightCm: 17 })).toBeNull()
    expect(inMacroRange('age', 18)).toBe(true)
  })
})
