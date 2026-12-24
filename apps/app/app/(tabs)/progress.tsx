import { useCallback, useEffect, useMemo, useState } from 'react'
import { Platform, RefreshControl, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import {
  bucketValues, exerciseShares, inPeriod, PROGRESS_METRICS, PROGRESS_RANGES, progressPeriod, regionShares, sessionsBefore, sumSessions,
  todayStr, uiMessage, useTranslation, weightShort, type ProgressMetric, type ProgressRange, type ProgressStats,
} from '@lyftr/shared'
import { AppText, Button, Card, EmptyState, ErrorState, PageHeader, Screen, scrollBleed, SectionHeader, SegmentedControl, Skeleton } from '../../src/components/ui'
import { Activity, Dumbbell, History, PersonStanding, TrendingUp } from '../../src/components/ui/icons'
import { NoFigures } from '../../src/components/ui/NoFigures'
import { bucketName, bucketTick, metricText } from '../../src/components/progress/format'
import { MuscleRankMap } from '../../src/components/progress/MuscleRankMap'
import { ProgressChart } from '../../src/components/progress/ProgressChart'
import { ProgressTimeline } from '../../src/components/progress/ProgressTimeline'
import { ShareBars } from '../../src/components/progress/ShareBars'
import { useProgress } from '../../src/components/progress/useProgress'
import { useSessionPillInset } from '../../src/components/workouts/SessionPill'
import { useSettingsStore } from '../../src/lib/lyftr'
import { useBreakpoint } from '../../src/lib/useBreakpoint'
import { useDisplayUnit } from '../../src/lib/useUnitKnown'
import { useTheme } from '../../src/theme/useTheme'
import { muscleChipLabel } from '../../src/utils/exerciseUtils'

const CHART_HEIGHT = 180
const TOP_EXERCISES = 8
const MOST_BY = ['muscles', 'exercises'] as const

function Figures({ stats }: { stats: ProgressStats }) {
  const { t } = useTranslation()
  const unit = useDisplayUnit()
  const { lg } = useBreakpoint()
  const wide = Platform.OS === 'web' && lg
  const [range, setRange] = useState<ProgressRange>('4w')
  // Someone who trains without weights has no volume: their sets are the figure that moves.
  const [metric, setMetric] = useState<ProgressMetric>(() => (sumSessions(stats.sessions, 'volume') > 0 ? 'volume' : 'sets'))
  const [by, setBy] = useState<(typeof MOST_BY)[number]>('muscles')
  const [chartWidth, setChartWidth] = useState(0)

  const today = todayStr()
  const period = useMemo(() => progressPeriod(range, today, stats.sessions[0]?.day), [range, today, stats])
  const sessions = useMemo(() => inPeriod(stats.sessions, period), [stats, period])
  const before = useMemo(() => sessionsBefore(stats.sessions, range, period, today), [stats, range, period, today])

  const total = sumSessions(sessions, metric)
  const wUnit = weightShort(unit)
  const unitText = {
    volume: t('progress.trend.lifted', { unit: wUnit }),
    sets: t('progress.trend.setsUnit', { count: total }),
    workouts: t('progress.trend.workoutsUnit', { count: total }),
    minutes: t('progress.trend.minutesUnit'),
  }[metric]
  const withUnit = (v: number) => (metric === 'volume' ? t('progress.trend.tooltip', { value: metricText(metric, v, unit), unit: wUnit }) : metricText(metric, v, unit))
  const unreadable = metric === 'volume' && !unit
  const bars = bucketValues(sessions, period, metric).map((value, i) => ({
    value, text: withUnit(value), tick: bucketTick(period.starts[i], period.size), name: bucketName(period.starts[i], period.size),
  }))

  const muscles = regionShares(stats, sessions)
  const names = new Map(stats.exercises.map((e) => [String(e.id), e.name]))
  const shares = by === 'muscles' ? muscles : exerciseShares(sessions)
  const rows = (by === 'muscles' ? shares : shares.slice(0, TOP_EXERCISES))
    .map((s) => ({ ...s, label: by === 'muscles' ? muscleChipLabel(s.key) : names.get(s.key) ?? '' }))

  const none = <AppText variant="body" color="muted" className="py-6 text-center">{t('progress.trend.none')}</AppText>

  const trendCard = (
    <Card>
      <SectionHeader icon={TrendingUp} title={t('progress.trend.title')} className="mb-3" />
      <SegmentedControl size="sm" options={PROGRESS_METRICS.map((m) => ({ value: m, label: t(`progress.trend.${m}`) }))} value={metric} onChange={setMetric} />
      <View className="mt-4 flex-row flex-wrap items-baseline gap-x-2">
        <AppText variant="numeric" testID="progress-total">{metricText(metric, total, unit)}</AppText>
        <AppText variant="body" color="secondary">{unitText}</AppText>
      </View>
      {before.length > 0 && !unreadable ? (
        <AppText variant="caption" color="muted">{t('progress.trend.before', { value: withUnit(sumSessions(before, metric)) })}</AppText>
      ) : null}
      <View className="mt-2" onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
        {sessions.length === 0 ? none : unreadable ? <NoFigures height={CHART_HEIGHT} /> : (
          <ProgressChart bars={bars} width={chartWidth} height={CHART_HEIGHT} label={`${t('progress.trend.title')}: ${t(`progress.trend.${metric}`)}`} />
        )}
      </View>
    </Card>
  )

  const mostCard = (
    <Card>
      <SectionHeader icon={Dumbbell} title={t('progress.most.title')} className="mb-3" />
      <SegmentedControl size="sm" className="mb-4" options={MOST_BY.map((v) => ({ value: v, label: t(`progress.most.${v}`) }))} value={by} onChange={setBy} />
      {sessions.length === 0 ? none : rows.length === 0 ? (
        <AppText variant="body" color="muted" className="py-6 text-center">{t('progress.most.cardioOnly')}</AppText>
      ) : (
        <>
          <ShareBars rows={rows} total={shares.reduce((n, s) => n + s.sets, 0)} />
          {by === 'muscles' ? <AppText variant="caption" color="muted" className="mt-4">{t('progress.most.hint')}</AppText> : null}
        </>
      )}
    </Card>
  )

  const mapCard = (
    <Card>
      <SectionHeader icon={PersonStanding} title={t('progress.ranks.title')} />
      <AppText variant="caption" color="muted" className="mb-4 mt-1">{t('progress.ranks.hint')}</AppText>
      <MuscleRankMap stats={stats} />
    </Card>
  )

  const timelineCard = (
    <Card>
      <SectionHeader icon={History} title={t('progress.timeline.title')} className="mb-1" />
      {/* Keyed so a new period starts from its newest workouts again. */}
      {sessions.length === 0 ? none : <ProgressTimeline key={range} stats={stats} sessions={sessions} unit={unit} />}
    </Card>
  )

  return (
    <>
      <View role="group" aria-label={t('progress.rangeLabel')}>
        <SegmentedControl options={PROGRESS_RANGES.map((r) => ({ value: r, label: t(`progress.range.${r}`) }))} value={range} onChange={setRange} />
      </View>
      {wide ? (
        <View className="flex-row items-start gap-5">
          <View className="min-w-0 flex-1 gap-5">{trendCard}{timelineCard}</View>
          <View className="min-w-0 flex-1 gap-5">{mostCard}{mapCard}</View>
        </View>
      ) : <>{trendCard}{mostCard}{mapCard}{timelineCard}</>}
    </>
  )
}

export default function Progress() {
  const { t } = useTranslation()
  const { accent } = useTheme()
  const pillInset = useSessionPillInset()
  const { stats, error, reload } = useProgress()
  const fetchSettings = useSettingsStore((s) => s.fetch)
  useEffect(() => { void fetchSettings() }, [fetchSettings])
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    setBusy(true)
    await reload().catch(() => {})
    setBusy(false)
  }, [reload])

  return (
    <Screen maxWidth="wide">
      <ScrollView
        style={scrollBleed} showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, gap: 20, paddingTop: 16, paddingBottom: 40 + pillInset }}
        refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} tintColor={accent} colors={[accent]} />}
      >
        <PageHeader title={t('progress.title')} subtitle={t('progress.subtitle')} />
        {stats && stats.sessions.length > 0 ? <Figures stats={stats} /> : stats ? (
          <EmptyState icon={Activity} title={t('progress.empty.title')} subtitle={t('progress.empty.hint')}
            action={<Button title={t('progress.empty.start')} onPress={() => router.navigate('/workouts/start')} />} />
        ) : error ? (
          <ErrorState size="page" title={t('progress.loadFailed')} message={uiMessage(error)} onRetry={refresh} retrying={busy} />
        ) : (
          <>
            <Skeleton height={50} radius={12} />
            <Skeleton height={330} radius={16} />
            <Skeleton height={260} radius={16} />
          </>
        )}
      </ScrollView>
    </Screen>
  )
}
