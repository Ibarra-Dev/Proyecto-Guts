import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import {
  displayToLbs,
  formatNumber,
  inMacroRange,
  lbsToDisplay,
  MACRO_LIMITS,
  macroTargets,
  PHASE_GOAL,
  profileAge,
  profileReady,
  round1,
  todayStr,
  useAsyncAction,
  useTranslation,
  type ActivityLevel,
  type BodyProfile,
  type BodySex,
  type MacroField,
  type NutritionGoal,
} from '@lyftr/shared'
import { AppText, Card, FieldHeader, FormNumber, FormPage, IconTileGroup, Muted, SegmentedControl, useDiscardGuard } from '../../../src/components/ui'
import { Activity, Target, User } from '../../../src/components/ui/icons'
import { client, useSettingsStore } from '../../../src/lib/lyftr'

const ACTIVITIES = ['sedentary', 'light', 'moderate', 'high'] as const
const GOALS = ['lose', 'maintain', 'gain'] as const

const toKg = (value: number, unit: string) => lbsToDisplay(displayToLbs(value, unit), 'kg')

function Macro({ label, grams }: { label: string; grams: number }) {
  return (
    <View className="flex-1 items-center gap-0.5 rounded-xl bg-surface-overlay px-1 py-3">
      <AppText variant="heading">{formatNumber(grams, { decimals: 0 })} g</AppText>
      <AppText variant="caption" color="muted" numberOfLines={1}>{label}</AppText>
    </View>
  )
}

// Works out the four nutrition targets and saves them over the ones Settings holds. The body
// figures typed here are not kept (those are the Weight tab's, app/(tabs)/weight/profile.tsx): only the targets are.
export default function TargetCalculatorScreen() {
  const { t } = useTranslation()
  const unit = useSettingsStore((s) => s.settings.weight_unit)
  const ready = useSettingsStore((s) => s.loaded && !s.loadFailed)
  const fetchSettings = useSettingsStore((s) => s.fetch)
  const updateSettings = useSettingsStore((s) => s.update)

  const [pickedSex, setSex] = useState<BodySex | null>(null)
  const [typedAge, setAge] = useState<string | null>(null)
  const [typedHeight, setHeight] = useState<string | null>(null)
  const [typedWeight, setTypedWeight] = useState<string | null>(null)
  const [latestLbs, setLatestLbs] = useState(0)
  const [pickedActivity, setActivity] = useState<ActivityLevel | null>(null)
  const [pickedGoal, setGoal] = useState<NutritionGoal | null>(null)
  const [profile, setProfile] = useState<BodyProfile | null>(null)

  useEffect(() => { void fetchSettings() }, [fetchSettings])

  // The last weigh-in and the profile the Weight tab keeps save typing it all again. Without them, or
  // offline, the fields are simply empty.
  useEffect(() => {
    let live = true
    client.bodyAPI.profile().then((p) => { if (live && profileReady(p)) setProfile(p) }, () => {})
    client.weightAPI.stats().then((s) => { if (live) setLatestLbs(s?.latest ?? 0) }, () => {})
    return () => { live = false }
  }, [])

  const sex = pickedSex ?? profile?.sex ?? 'male'
  const age = typedAge ?? (profile ? String(profileAge(profile, todayStr())) : '')
  const height = typedHeight ?? (profile ? String(profile.height_cm) : '')
  const activity = pickedActivity ?? profile?.activity ?? 'moderate'
  const goal = pickedGoal ?? (profile ? PHASE_GOAL[profile.phase] : 'maintain')
  const weight = typedWeight ?? (latestLbs > 0 ? String(round1(lbsToDisplay(latestLbs, unit))) : '')
  const figures: Record<MacroField, number> = {
    age: parseFloat(age),
    heightCm: parseFloat(height),
    weightKg: toKg(parseFloat(weight), unit),
  }
  const targets = macroTargets({ sex, activity, goal, ...figures })
  const guard = useDiscardGuard(typedAge !== null || typedHeight !== null || typedWeight !== null)

  // Said once a number looks finished, not on the first digit of a height.
  const errorFor = (field: MacroField, text: string, digits: number): string | null => {
    if (text.length < digits || inMacroRange(field, figures[field])) return null
    if (field === 'age' && figures.age < MACRO_LIMITS.age.min) return t('settings.targets.calculator.errors.adults')
    const limits = MACRO_LIMITS[field]
    const shown = (kg: number) => formatNumber(Math.round(field === 'weightKg' && unit !== 'kg' ? displayToLbs(kg, 'kg') : kg), { decimals: 0 })
    return t('settings.targets.calculator.errors.range', { min: shown(limits.min), max: shown(limits.max) })
  }

  const errors: Record<MacroField, string | null> = {
    age: errorFor('age', age, 2),
    heightCm: errorFor('heightCm', height, 3),
    weightKg: errorFor('weightKg', weight, 2),
  }

  const save = useAsyncAction(async () => {
    if (!targets) return
    await updateSettings(targets)
    guard.allowLeave()
    if (router.canGoBack()) router.back()
    else router.navigate('/settings')
  }, t('settings.targets.saveFailed'))

  return (
    <FormPage
      title={t('settings.targets.calculator.title')}
      subtitle={<AppText variant="caption" color="muted" className="mt-0.5">{t('settings.targets.calculator.subtitle')}</AppText>}
      fallback="/settings"
      guard={guard}
      error={save.error}
      primary={{ label: t('settings.targets.calculator.save'), onPress: () => { void save.run() }, busy: save.busy, disabled: !targets || !ready }}
    >
      <Card className="gap-4">
        <View>
          <FieldHeader icon={User} label={t('settings.targets.calculator.sex.label')} />
          <SegmentedControl
            value={sex}
            onChange={setSex}
            options={[
              { value: 'male', label: t('settings.targets.calculator.sex.male') },
              { value: 'female', label: t('settings.targets.calculator.sex.female') },
            ]}
          />
          <Muted className="mt-2 text-xs">{t('settings.targets.calculator.sex.hint')}</Muted>
        </View>
        <FormNumber label={t('settings.targets.calculator.age.label')} value={age} onChange={setAge} unit={t('settings.targets.calculator.age.unit')} error={errors.age} />
        <FormNumber label={t('settings.targets.calculator.height.label')} value={height} onChange={setHeight} mode="decimal" unit={t('settings.targets.calculator.height.unit')} error={errors.heightCm} />
        <FormNumber label={t('settings.targets.calculator.weight.label')} value={weight} onChange={setTypedWeight} unit={unit} mode="decimal" error={errors.weightKg} />
      </Card>

      <Card>
        <FieldHeader icon={Activity} label={t('settings.targets.calculator.activity.label')} />
        <IconTileGroup
          label={t('settings.targets.calculator.activity.label')}
          value={activity}
          onChange={setActivity}
          options={ACTIVITIES.map((v) => ({ value: v, label: t(`settings.targets.calculator.activity.${v}`) }))}
        />
      </Card>

      <Card>
        <FieldHeader icon={Target} label={t('settings.targets.calculator.goal.label')} />
        <IconTileGroup
          label={t('settings.targets.calculator.goal.label')}
          value={goal}
          onChange={setGoal}
          options={GOALS.map((v) => ({ value: v, label: t(`settings.targets.calculator.goal.${v}`) }))}
        />
      </Card>

      <Card className="gap-3">
        <AppText variant="label" color="muted">{t('settings.targets.calculator.result.title')}</AppText>
        {targets ? (
          <>
            <AppText variant="heading" className="text-center" style={{ fontSize: 34, lineHeight: 42 }}>
              {formatNumber(targets.calorie_target, { decimals: 0, grouped: true })} kcal
            </AppText>
            <View className="flex-row gap-2">
              <Macro label={t('settings.targets.calculator.macros.protein')} grams={targets.protein_target} />
              <Macro label={t('settings.targets.calculator.macros.carbs')} grams={targets.carb_target} />
              <Macro label={t('settings.targets.calculator.macros.fat')} grams={targets.fat_target} />
            </View>
          </>
        ) : (
          <Muted>{t('settings.targets.calculator.result.empty')}</Muted>
        )}
        <Muted className="text-xs">{t('settings.targets.calculator.disclaimer')}</Muted>
      </Card>
    </FormPage>
  )
}
