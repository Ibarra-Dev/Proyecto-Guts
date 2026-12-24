import { View } from 'react-native'
import { router } from 'expo-router'
import { formatNumber, uiMessage, useTranslation } from '@lyftr/shared'
import { AppText, Button, Card, ErrorState, SectionHeader, Skeleton } from '../ui'
import { Ruler } from '../ui/icons'
import { CalorieFigures, Verdict } from './parts'
import type { useBody } from './useBody'

// The Weight tab's summary: how the phase is going, the calories, the body fat, and the way to more.
export function BodyCard({ body, error, reload }: ReturnType<typeof useBody>) {
  const { t } = useTranslation()
  if (error) {
    return <Card><ErrorState title={t('body.loadFailed')} message={uiMessage(error)} onRetry={() => { void reload() }} /></Card>
  }
  if (!body) return <Skeleton height={230} radius={16} />
  const { profile, calories, fat, review } = body
  if (!profile || !review) {
    return (
      <Card className="gap-3">
        <SectionHeader icon={Ruler} title={t('body.setup.title')} />
        <AppText variant="body" color="secondary">{t('body.setup.body')}</AppText>
        <Button title={t('body.setup.action')} variant="secondary" onPress={() => router.push('/weight/profile')} />
      </Card>
    )
  }
  return (
    <Card className="gap-4">
      <SectionHeader
        icon={Ruler}
        title={t('body.title')}
        right={fat ? <AppText variant="caption" color="secondary">{t('body.fat.short', { percent: formatNumber(fat.percent, { decimals: 0 }) })}</AppText> : undefined}
      />
      <Verdict review={review} profile={profile} />
      {calories ? <CalorieFigures calories={calories} phase={profile.phase} /> : null}
      <View className="flex-row gap-2">
        <Button className="flex-1" variant="secondary" title={t('body.view')} numberOfLines={1} onPress={() => router.push('/weight/analysis')} />
        <Button className="flex-1" variant="secondary" title={t('body.addSizes')} numberOfLines={1} onPress={() => router.push('/weight/measure')} />
      </View>
    </Card>
  )
}
