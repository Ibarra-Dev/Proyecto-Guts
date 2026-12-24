import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import {
  BODY_SIZE_LIMITS, entryDay, formatDay, formatNumber, profileAge, displayWeight, todayStr, uiMessage, useTranslation, weightShort,
  type BodyMeasurement, type BodySize,
} from '@lyftr/shared'
import { AppText, Button, Card, EmptyState, ErrorState, Muted, PageHeader, Screen, scrollBleed, SectionHeader, SettingsRow, Skeleton } from '../../../src/components/ui'
import { Activity, Flame, Ruler, User } from '../../../src/components/ui/icons'
import { UnitAsk } from '../../../src/components/settings/UnitQuestion'
import { CalorieFigures, PhaseChanges, Verdict } from '../../../src/components/body/parts'
import { useBody, type Body } from '../../../src/components/body/useBody'
import { useSessionPillInset } from '../../../src/components/workouts/SessionPill'
import { useSettingsStore } from '../../../src/lib/lyftr'
import { useDisplayUnit } from '../../../src/lib/useUnitKnown'
import { useTheme } from '../../../src/theme/useTheme'

const SIZES = Object.keys(BODY_SIZE_LIMITS) as BodySize[]

function Analysis({ body }: { body: Body }) {
  const { t } = useTranslation()
  const unit = useDisplayUnit()
  const { profile, calories, fat, review, measurements, latestLbs } = body
  if (!profile || !review) {
    return (
      <EmptyState icon={Ruler} title={t('body.setup.title')} subtitle={t('body.setup.body')}
        action={<Button title={t('body.setup.action')} onPress={() => router.push('/weight/profile')} />} />
    )
  }
  const male = profile.sex === 'male'
  const sizes = (m: BodyMeasurement) =>
    SIZES.filter((s) => m[s] != null).map((s) => t('body.history.item', { name: t(`body.size.${s}`), value: formatNumber(m[s]!) })).join(' · ')
  return (
    <>
      <Card className="gap-4">
        <SectionHeader icon={Activity} title={t('body.review.title')} />
        <Verdict full review={review} profile={profile} resting={calories?.resting} />
        <PhaseChanges review={review} phase={profile.phase} weightLbs={latestLbs} />
      </Card>

      <Card className="gap-3">
        <SectionHeader icon={Flame} title={t('body.calories.title')} />
        {calories ? (
          <>
            <CalorieFigures calories={calories} phase={profile.phase} />
            {calories.cut === null ? <AppText variant="body" color="secondary">{t('body.calories.noCut')}</AppText> : null}
            <AppText variant="body">{t('body.calories.protein', { grams: formatNumber(calories.protein, { decimals: 0 }) })}</AppText>
            <Muted className="text-xs">
              {t('body.calories.basis', { weight: unit ? formatNumber(displayWeight(latestLbs, unit)) : '–', unit: weightShort(unit), height: formatNumber(profile.height_cm), age: profileAge(profile, todayStr()) })}
            </Muted>
          </>
        ) : <Muted>{t(latestLbs > 0 ? 'body.calories.outOfRange' : 'body.calories.needWeight')}</Muted>}
      </Card>

      <Card className="gap-2">
        <SectionHeader icon={User} title={t('body.fat.title')} />
        {fat ? (
          <>
            <AppText variant="numeric" testID="body-fat">{t('body.fat.value', { percent: formatNumber(fat.percent, { decimals: 0 }) })}</AppText>
            <AppText variant="body">{t('body.fat.range', { low: formatNumber(fat.low, { decimals: 0 }), high: formatNumber(fat.high, { decimals: 0 }) })}</AppText>
            <Muted className="text-xs">{t(fat.method === 'navy' ? 'body.fat.navy' : male ? 'body.fat.waistMale' : 'body.fat.waistFemale')}</Muted>
            <Muted className="text-xs">{t('body.fat.note')}</Muted>
          </>
        ) : <Muted>{t(male ? 'body.fat.empty' : 'body.fat.emptyFemale')}</Muted>}
      </Card>

      <Card>
        <SectionHeader icon={Ruler} title={t('body.history.title')} className="mb-2" />
        {measurements.length === 0 ? <Muted className="mb-3">{t('body.history.empty')}</Muted> : measurements.map((m, i) => (
          <SettingsRow
            key={m.id}
            label={formatDay(entryDay(m), 'monthDayYear')}
            description={sizes(m)}
            divider={i > 0}
            chevron
            href={`/weight/measure?id=${m.id}`}
            onPress={() => router.push(`/weight/measure?id=${m.id}`)}
          />
        ))}
        <Button className="mt-2" title={t('body.addSizes')} onPress={() => router.push('/weight/measure')} />
      </Card>

      <Button variant="secondary" title={t('body.editProfile')} onPress={() => router.push('/weight/profile')} />
      <Muted className="text-xs">{t('body.review.disclaimer')}</Muted>
    </>
  )
}

export default function BodyAnalysisScreen() {
  const { t } = useTranslation()
  const { accent } = useTheme()
  const pillInset = useSessionPillInset()
  const { body, error, reload } = useBody()
  const fetchSettings = useSettingsStore((s) => s.fetch)
  useEffect(() => { void fetchSettings() }, [fetchSettings])
  const [busy, setBusy] = useState(false)
  const refresh = () => {
    setBusy(true)
    void reload().finally(() => setBusy(false))
  }
  return (
    <Screen maxWidth="medium">
      <ScrollView
        style={scrollBleed} showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 + pillInset }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} tintColor={accent} colors={[accent]} />}
      >
        <View className="gap-5 py-4">
          <PageHeader
            title={t('body.title')}
            subtitle={t('body.subtitle')}
            back={{ onPress: () => (router.canGoBack() ? router.back() : router.replace('/weight')), label: t('weight.detail.backToWeight') }}
          />
          {body ? <Analysis body={body} /> : error ? (
            <ErrorState size="page" title={t('body.loadFailed')} message={uiMessage(error)} onRetry={refresh} retrying={busy} />
          ) : (
            <>
              <Skeleton height={230} radius={16} />
              <Skeleton height={220} radius={16} />
              <Skeleton height={160} radius={16} />
            </>
          )}
        </View>
      </ScrollView>
      <UnitAsk />
    </Screen>
  )
}
