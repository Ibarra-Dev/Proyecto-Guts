import { memo, useMemo, useState } from 'react'
import { Platform, View } from 'react-native'
import Body, { type Slug } from 'react-native-body-highlighter'
import { BODY_REGIONS, MUSCLE_RANKS, muscleRanks, useTranslation, type MuscleRank, type MuscleRankId, type ProgressStats } from '@lyftr/shared'
import { useTheme } from '../../theme/useTheme'
import { muscleChipLabel, muscleLabel, muscleToBodySlugs } from '../../utils/exerciseUtils'
import { AppText, Button } from '../ui'
import { bodyFill } from '../workouts/bodyFigure'
import { wholeNumber } from './format'

// Metals, in the order of MUSCLE_RANKS. Two of them are greys by nature, so a colour is never the
// only sign: every muscle's rank is written in the list under the figure.
const METAL: Record<'light' | 'dark', Record<MuscleRankId, string>> = {
  light: { iron: '#57534e', bronze: '#b45309', silver: '#94a3b8', gold: '#eab308', platinum: '#0d9488', diamond: '#2563eb' },
  dark: { iron: '#5f6b80', bronze: '#c2703d', silver: '#cbd5e1', gold: '#facc15', platinum: '#2dd4bf', diamond: '#60a5fa' },
}

// The library paints a part without data in a grey of its own, whatever the default fill says, so
// every part of the figure is named.
const PARTS: Slug[] = [
  'abs', 'adductors', 'ankles', 'biceps', 'calves', 'chest', 'deltoids', 'feet', 'forearm', 'gluteal', 'hair', 'hamstring', 'hands', 'head',
  'knees', 'lower-back', 'neck', 'obliques', 'quadriceps', 'tibialis', 'trapezius', 'triceps', 'upper-back',
]

const FIGURE_WIDTH = 200
const FIGURE_GAP = 16
const MAX_SCALE = 0.85
const SHORT_LIST = 5
const SIDES = ['front', 'back'] as const

function RankRow({ row, color }: { row: MuscleRank; color: string }) {
  const { t } = useTranslation()
  return (
    <View accessible className="gap-1.5">
      <View className="flex-row items-center gap-2">
        <View className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
        <AppText variant="bodySemibold" className="min-w-0 flex-1" numberOfLines={1}>{muscleChipLabel(row.region)}</AppText>
        <AppText variant="bodySemibold">{t(`progress.ranks.${row.rank}`)}</AppText>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <View className="h-full rounded-full" style={{ width: `${Math.max(2, row.progress * 100)}%`, backgroundColor: color }} />
      </View>
      <View className="flex-row justify-between gap-3">
        <AppText variant="caption" color="secondary">{t('progress.ranks.sets', { count: row.sets, n: wholeNumber(row.sets) })}</AppText>
        <AppText variant="caption" color="secondary">
          {row.next ? t('progress.ranks.missing', { count: row.next.missing, n: wholeNumber(row.next.missing), rank: t(`progress.ranks.${row.next.rank}`) }) : t('progress.ranks.top')}
        </AppText>
      </View>
    </View>
  )
}

export const MuscleRankMap = memo(function MuscleRankMap({ stats }: { stats: ProgressStats }) {
  const { t } = useTranslation()
  const { isDark } = useTheme()
  const [width, setWidth] = useState(0)
  const [all, setAll] = useState(false)
  const metal = METAL[isDark ? 'dark' : 'light']
  const ranks = useMemo(() => muscleRanks(stats), [stats])
  const parts = useMemo(() => {
    const fill = new Map(ranks.flatMap((r) => muscleToBodySlugs(r.region).map((slug) => [slug, metal[r.rank]] as const)))
    return PARTS.map((slug) => ({ slug, color: fill.get(slug) ?? bodyFill(isDark) }))
  }, [ranks, metal, isDark])
  const untrained = BODY_REGIONS.filter((m) => !ranks.some((r) => r.region === m))
  const scale = width > 0 ? Math.min(MAX_SCALE, (width - FIGURE_GAP) / 2 / FIGURE_WIDTH) : MAX_SCALE
  // The list below says all of it.
  const hidden = Platform.OS === 'web' ? { 'aria-hidden': true } : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View {...hidden} className="flex-row items-start justify-center" style={{ gap: FIGURE_GAP }}>
        {SIDES.map((side) => (
          <View key={side} className="items-center gap-1">
            <Body data={parts} side={side} scale={scale} border="none" />
            <AppText variant="caption" color="muted">{t(`bodyMap.${side}`)}</AppText>
          </View>
        ))}
      </View>

      <AppText variant="caption" color="secondary" className="mb-2 mt-4">{t('progress.ranks.setsFrom')}</AppText>
      <View className="flex-row flex-wrap gap-x-4 gap-y-2">
        {MUSCLE_RANKS.map((r) => (
          <View key={r.id} accessible accessibilityLabel={t('progress.ranks.from', { rank: t(`progress.ranks.${r.id}`), n: wholeNumber(r.from) })} className="flex-row items-center gap-1.5">
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: metal[r.id] }} />
            <AppText variant="caption" color="secondary">{t(`progress.ranks.${r.id}`)}</AppText>
            <AppText variant="caption" color="muted" style={{ fontVariant: ['tabular-nums'] }}>{wholeNumber(r.from)}+</AppText>
          </View>
        ))}
      </View>

      {ranks.length === 0 ? (
        <AppText variant="body" color="muted" className="mt-4">{t('progress.ranks.none')}</AppText>
      ) : (
        <>
          <View className="mt-5 gap-4">
            {(all ? ranks : ranks.slice(0, SHORT_LIST)).map((r) => <RankRow key={r.region} row={r} color={metal[r.rank]} />)}
          </View>
          {ranks.length > SHORT_LIST ? (
            <Button variant="ghost" title={t(all ? 'progress.ranks.showLess' : 'progress.ranks.showAll')} onPress={() => setAll((v) => !v)} className="mt-2" />
          ) : null}
          {untrained.length > 0 ? (
            <AppText variant="caption" color="muted" className="mt-3">{t('progress.ranks.untrained', { muscles: untrained.map(muscleLabel).join(', ') })}</AppText>
          ) : null}
        </>
      )}
    </View>
  )
})
