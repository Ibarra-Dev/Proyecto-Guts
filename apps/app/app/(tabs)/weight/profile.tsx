import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import {
  birthYearFor, bodyFiguresError, formatNumber, MACRO_LIMITS, profileAge, profileReady, todayStr, uiMessage, useAsyncAction, useTranslation,
  type BodyProfile, type UiMessage,
} from '@lyftr/shared'
import {
  AppText, Card, DateInput, ErrorState, FieldHeader, FormNumber, FormPage, IconTileGroup, Loading, Muted, Screen, SegmentedControl, useDiscardGuard,
} from '../../../src/components/ui'
import { Activity, Target, User } from '../../../src/components/ui/icons'
import { client } from '../../../src/lib/lyftr'

const ACTIVITIES = ['sedentary', 'light', 'moderate', 'high'] as const
const PHASES = ['cut', 'maintain', 'bulk'] as const
const SEXES = ['male', 'female'] as const

function ProfileForm({ saved }: { saved: BodyProfile | null }) {
  const { t } = useTranslation()
  const today = todayStr()
  const [sex, setSex] = useState<BodyProfile['sex']>(saved?.sex ?? 'male')
  const [age, setAge] = useState(saved ? String(profileAge(saved, today)) : '')
  const [height, setHeight] = useState(saved ? String(saved.height_cm) : '')
  const [activity, setActivity] = useState<BodyProfile['activity']>(saved?.activity ?? 'moderate')
  const [phase, setPhase] = useState<BodyProfile['phase']>(saved?.phase ?? 'maintain')
  const [since, setSince] = useState(saved?.phase_since || today)
  const [dirty, setDirty] = useState(false)
  const guard = useDiscardGuard(dirty)
  const edit = <T,>(set: (v: T) => void) => (v: T) => { setDirty(true); set(v) }

  // A new phase starts today unless they say otherwise; going back to the saved one gives its day back.
  const choosePhase = edit((next: BodyProfile['phase']) => {
    setPhase(next)
    setSince(saved && next === saved.phase ? saved.phase_since : today)
  })

  const problem = (field: 'age' | 'heightCm', text: string) => bodyFiguresError(field, parseFloat(text))
  // Said once a number looks finished, not on the first digit of a height.
  const errorFor = (field: 'age' | 'heightCm', text: string, digits: number) => {
    const bad = text.length < digits ? null : problem(field, text)
    if (!bad) return null
    if (bad === 'adults') return t('settings.targets.calculator.errors.adults')
    const { min, max } = MACRO_LIMITS[field]
    return t('settings.targets.calculator.errors.range', { min: formatNumber(min), max: formatNumber(max) })
  }
  const ageError = errorFor('age', age, 2)
  const heightError = errorFor('heightCm', height, 3)
  const ready = !problem('age', age) && !problem('heightCm', height)

  const save = useAsyncAction(async () => {
    const years = parseFloat(age)
    // The year they were born is kept as it was unless the age was changed: each new year would move it.
    const birth_year = saved && profileAge(saved, today) === years ? saved.birth_year : birthYearFor(years, today)
    await client.bodyAPI.setProfile({ sex, height_cm: parseFloat(height), birth_year, activity, phase, phase_since: since })
    guard.allowLeave()
    if (router.canGoBack()) router.back()
    else router.replace('/weight')
  }, t('body.profile.saveFailed'))

  return (
    <FormPage
      title={t('body.profile.title')}
      subtitle={<AppText variant="caption" color="muted" className="mt-0.5">{t('body.profile.subtitle')}</AppText>}
      fallback="/weight"
      guard={guard}
      error={save.error}
      primary={{ label: t('body.profile.save'), onPress: () => { void save.run() }, busy: save.busy, disabled: !ready }}
    >
      <Card className="gap-4">
        <View>
          <FieldHeader icon={Target} label={t('body.profile.phase')} />
          <SegmentedControl value={phase} onChange={choosePhase} options={PHASES.map((v) => ({ value: v, label: t(`body.phase.${v}`) }))} />
        </View>
        <View className="gap-1.5">
          <DateInput label={t('body.profile.since')} value={since} onChange={edit(setSince)} maximumDate={new Date()} />
          <Muted className="text-xs">{t('body.profile.sinceHint')}</Muted>
        </View>
      </Card>

      <Card className="gap-4">
        <View>
          <FieldHeader icon={User} label={t('settings.targets.calculator.sex.label')} />
          <SegmentedControl value={sex} onChange={edit(setSex)} options={SEXES.map((v) => ({ value: v, label: t(`settings.targets.calculator.sex.${v}`) }))} />
          <Muted className="mt-2 text-xs">{t('body.profile.sexHint')}</Muted>
        </View>
        <FormNumber required label={t('settings.targets.calculator.age.label')} value={age} onChange={edit(setAge)} unit={t('settings.targets.calculator.age.unit')} error={ageError} />
        <FormNumber required mode="decimal" label={t('settings.targets.calculator.height.label')} value={height} onChange={edit(setHeight)} unit={t('settings.targets.calculator.height.unit')} error={heightError} />
      </Card>

      <Card>
        <FieldHeader icon={Activity} label={t('settings.targets.calculator.activity.label')} />
        <IconTileGroup
          label={t('settings.targets.calculator.activity.label')}
          value={activity}
          onChange={edit(setActivity)}
          options={ACTIVITIES.map((v) => ({ value: v, label: t(`settings.targets.calculator.activity.${v}`) }))}
        />
      </Card>
    </FormPage>
  )
}

// The figures the body analysis needs besides weight. The form waits for what is saved: opened empty
// after a failed read, a save would replace it.
export default function BodyProfileScreen() {
  const { t } = useTranslation()
  const [saved, setSaved] = useState<BodyProfile | null>(null)
  const [error, setError] = useState<UiMessage | null>(null)
  const load = useCallback(() => {
    setError(null)
    client.bodyAPI.profile().then(setSaved, (cause) => setError({ key: 'body.loadFailed', cause }))
  }, [])
  useEffect(load, [load])
  if (saved) return <ProfileForm saved={profileReady(saved) ? saved : null} />
  if (!error) return <Loading />
  return <Screen maxWidth="medium"><ErrorState size="page" title={t('body.loadFailed')} message={uiMessage(error)} onRetry={load} /></Screen>
}
