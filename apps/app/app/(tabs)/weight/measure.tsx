import { useCallback, useEffect, useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import {
  BODY_SIZE_LIMITS, dayToInstant, entryDay, formatDay, formatNumber, todayStr, uiMessage, useAsyncAction, useTranslation,
  type BodyMeasurement, type BodySize, type BodySizes, type UiMessage,
} from '@lyftr/shared'
import { AppText, Button, Card, DateInput, ErrorState, FormNumber, FormPage, Loading, Muted, Screen, SectionHeader, useDiscardGuard } from '../../../src/components/ui'
import { Ruler, User } from '../../../src/components/ui/icons'
import { client } from '../../../src/lib/lyftr'

const SIZES = Object.keys(BODY_SIZE_LIMITS) as BodySize[]

const leave = () => (router.canGoBack() ? router.back() : router.replace('/weight/analysis'))

function MeasureForm({ list, entry, male }: { list: BodyMeasurement[]; entry: BodyMeasurement | null; male: boolean }) {
  const { t } = useTranslation()
  const [text, setText] = useState(() => Object.fromEntries(SIZES.map((s) => [s, entry?.[s] != null ? String(entry[s]) : ''])) as Record<BodySize, string>)
  const [day, setDay] = useState(entry ? entryDay(entry) : todayStr())
  const [dirty, setDirty] = useState(false)
  const guard = useDiscardGuard(dirty)

  const inRange = (s: BodySize) => {
    const v = parseFloat(text[s])
    return v >= BODY_SIZE_LIMITS[s].min && v <= BODY_SIZE_LIMITS[s].max
  }
  const filled = SIZES.filter((s) => text[s] !== '')
  const ready = filled.length > 0 && filled.every(inRange)

  const save = useAsyncAction(async () => {
    const sizes: BodySizes = Object.fromEntries(filled.map((s) => [s, parseFloat(text[s])]))
    // An edit replaces the entry, so a box left empty clears its size; a new one adds to the day.
    if (entry) await client.bodyAPI.updateMeasurement(entry.id, sizes)
    else await client.bodyAPI.measure({ ...sizes, logged_on: day, logged_at: dayToInstant(day) })
    guard.allowLeave()
    leave()
  }, t('body.form.saveFailed'))

  const how = (s: BodySize) => (s === 'waist_cm' ? t(male ? 'body.how.waistMale' : 'body.how.waistFemale') : t(`body.how.${s}`))
  const field = (s: BodySize) => {
    const { min, max } = BODY_SIZE_LIMITS[s]
    // Said once a number looks finished, not on its first digit.
    const wrong = text[s].length >= 2 && !inRange(s) && (parseFloat(text[s]) >= 25 || text[s].length > 2)
    return (
      <FormNumber
        key={s}
        mode="decimal"
        label={t(`body.size.${s}`)}
        value={text[s]}
        onChange={(v) => { setDirty(true); setText((prev) => ({ ...prev, [s]: v })) }}
        unit={t('settings.targets.calculator.height.unit')}
        hint={how(s)}
        error={wrong ? t('body.form.range', { min: formatNumber(min), max: formatNumber(max) }) : null}
      />
    )
  }
  const forFat: BodySize[] = male ? ['waist_cm', 'neck_cm'] : ['waist_cm', 'neck_cm', 'hip_cm']

  return (
    <FormPage
      title={t(entry ? 'body.form.editTitle' : 'body.form.title')}
      subtitle={<AppText variant="caption" color="muted" className="mt-0.5">{entry ? formatDay(day, 'longDate') : t('body.form.subtitle')}</AppText>}
      fallback="/weight/analysis"
      guard={guard}
      error={save.error}
      primary={{ label: t('body.form.save'), onPress: () => { void save.run() }, busy: save.busy, disabled: !ready }}
      destructive={entry ? {
        label: t('body.form.delete'),
        confirmTitle: t('body.form.deleteTitle'),
        confirmMessage: t('body.form.deleteMessage', { date: formatDay(day, 'longDate') }),
        confirmLabel: t('body.form.deleteConfirm'),
        onConfirm: async () => { await client.bodyAPI.deleteMeasurement(entry.id); guard.allowLeave(); leave() },
        failedMessage: t('body.form.deleteFailed'),
      } : undefined}
    >
      {entry ? null : (
        <Card className="gap-2">
          <DateInput label={t('body.form.date')} value={day} onChange={setDay} maximumDate={new Date()} />
          {list.some((m) => entryDay(m) === day) ? <Muted className="text-xs">{t('body.form.sameDay')}</Muted> : null}
        </Card>
      )}
      <Card className="gap-4">
        <SectionHeader icon={User} title={t('body.form.forFat')} />
        {forFat.map(field)}
      </Card>
      <Card className="gap-4">
        <SectionHeader icon={Ruler} title={t('body.form.forProgress')} />
        {SIZES.filter((s) => !forFat.includes(s)).map(field)}
      </Card>
    </FormPage>
  )
}

// Adds a day's tape measurements, or with ?id edits one.
export default function MeasureScreen() {
  const { t } = useTranslation()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const [read, setRead] = useState<{ list: BodyMeasurement[]; male: boolean } | null>(null)
  const [error, setError] = useState<UiMessage | null>(null)
  const load = useCallback(() => {
    setError(null)
    Promise.all([client.bodyAPI.measurements(), client.bodyAPI.profile()]).then(
      ([list, profile]) => setRead({ list: list ?? [], male: profile?.sex !== 'female' }),
      (cause) => setError({ key: 'body.form.loadFailed', cause }),
    )
  }, [])
  useEffect(load, [load])

  const entry = id ? read?.list.find((m) => m.id === Number(id)) ?? null : null
  if (read && (!id || entry)) return <MeasureForm list={read.list} entry={entry} male={read.male} />
  if (!read && !error) return <Loading />
  return (
    <Screen maxWidth="medium">
      <ErrorState
        size="page"
        title={t('body.form.loadFailed')}
        message={error ? uiMessage(error) : t('weight.detail.gone')}
        onRetry={error ? load : undefined}
        secondary={<Button title={t('common.goBack')} variant="secondary" onPress={leave} />}
      />
    </Screen>
  )
}
