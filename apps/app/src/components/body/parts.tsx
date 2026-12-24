import { View } from 'react-native'
import {
  displayWeight, formatDay, formatNumber, MIN_DAYS, MIN_WEIGH_INS, PHASE_PACE, useTranslation, weightShort,
  type BodyCalories, type BodyPhase, type BodyProfile, type PhaseReview,
} from '@lyftr/shared'
import { useDisplayUnit } from '../../lib/useUnitKnown'
import { AppText, IconTile } from '../ui'
import { CheckCircle2, Clock, TriangleAlert } from '../ui/icons'

const COLUMNS = ['cut', 'maintain', 'bulk'] as const

// The three calorie figures side by side, the phase the person is in marked.
export function CalorieFigures({ calories, phase }: { calories: BodyCalories; phase: BodyPhase }) {
  const { t } = useTranslation()
  return (
    <View className="flex-row gap-2">
      {COLUMNS.map((c) => {
        const kcal = calories[c]
        const text = kcal === null ? '–' : formatNumber(kcal, { decimals: 0, grouped: true })
        const on = c === phase
        return (
          <View
            key={c}
            accessible
            accessibilityLabel={`${t(`body.calories.${c}`)}: ${text} ${t('body.calories.unit')}`}
            className={`min-w-0 flex-1 items-center rounded-xl border px-1 py-3 ${on ? 'border-brand-500/40 bg-brand-500/10' : 'border-transparent bg-surface-overlay'}`}
          >
            <AppText variant="caption" color={on ? 'brand' : 'muted'} numberOfLines={1}>{t(`body.calories.${c}`)}</AppText>
            <AppText variant="heading" style={{ fontVariant: ['tabular-nums'] }}>{text}</AppText>
            <AppText variant="caption" color="muted">{t('body.calories.unit')}</AppText>
          </View>
        )
      })}
    </View>
  )
}

// How the phase is going, in a sentence; `full` adds what to do about it.
export function Verdict({ review, profile, resting, full = false }: { review: PhaseReview; profile: BodyProfile; resting?: number; full?: boolean }) {
  const { t } = useTranslation()
  const { verdict, good, adjust } = review
  const advice = adjust === 0 ? null : t(adjust > 0 ? 'body.review.more' : 'body.review.less', { kcal: Math.abs(adjust) })
  return (
    <View className="flex-row gap-3">
      <IconTile icon={!verdict ? Clock : good ? CheckCircle2 : TriangleAlert} tone={!verdict ? 'muted' : good ? 'success' : 'warning'} />
      <View className="min-w-0 flex-1 gap-1">
        <AppText variant="caption" color="muted">
          {t('body.phaseLine', { phase: t(`body.phase.${profile.phase}`), date: formatDay(profile.phase_since, 'monthDay') })}
        </AppText>
        <AppText variant="bodySemibold">{verdict ? t(`body.verdict.${verdict}.title`) : t('body.review.waiting.title')}</AppText>
        <AppText variant="body" color="secondary">
          {verdict ? t(`body.verdict.${verdict}.body`) : t('body.review.waiting.body', { weighIns: MIN_WEIGH_INS, days: MIN_DAYS })}
        </AppText>
        {advice ? <AppText variant="bodySemibold" className="mt-1">{advice}</AppText> : null}
        {full && adjust < 0 && profile.phase === 'cut' && resting ? (
          <AppText variant="caption" color="muted">{t('body.review.floor', { kcal: formatNumber(resting, { decimals: 0, grouped: true }) })}</AppText>
        ) : null}
      </View>
    </View>
  )
}

const signed = (n: number, text: string) => (n > 0 ? `+${text}` : text)

function Change({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} className="min-w-0 flex-1 rounded-xl bg-surface-overlay px-3 py-2.5">
      <AppText variant="caption" color="muted" numberOfLines={1}>{label}</AppText>
      <AppText variant="bodySemibold" numberOfLines={1} adjustsFontSizeToFit style={{ fontVariant: ['tabular-nums'] }}>{value}</AppText>
    </View>
  )
}

// What the verdict was read from: the weekly pace and how the waist and arm changed in this phase.
export function PhaseChanges({ review, phase, weightLbs }: { review: PhaseReview; phase: BodyPhase; weightLbs: number }) {
  const { t } = useTranslation()
  const unit = useDisplayUnit()
  const wUnit = weightShort(unit)
  const cm = (n: number) => `${signed(n, formatNumber(n))} cm`
  const pace = (pct: number) => formatNumber(Math.abs(displayWeight((weightLbs * pct) / 100, unit)))
  // A cut's range is negative: its smaller loss is its `max`.
  const { min, max } = PHASE_PACE[phase]
  const ends = phase === 'cut' ? [max, min] : [min, max]
  const week = review.rateLbs === null ? null : displayWeight(review.rateLbs, unit)
  return (
    <View className="gap-2">
      {week !== null || review.waist !== null || review.arm !== null ? (
        <View className="flex-row gap-2">
          {week !== null ? <Change label={t('body.review.pace')} value={`${signed(week, formatNumber(week))} ${wUnit}`.trim()} /> : null}
          {review.waist !== null ? <Change label={t('body.review.waist')} value={cm(review.waist)} /> : null}
          {review.arm !== null ? <Change label={t('body.review.arm')} value={cm(review.arm)} /> : null}
        </View>
      ) : null}
      {unit && weightLbs > 0 ? (
        <AppText variant="caption" color="muted">
          {phase === 'maintain'
            ? t('body.review.targetMaintain', { max: pace(max), unit: wUnit })
            : t('body.review.target', { min: pace(ends[0]), max: pace(ends[1]), unit: wUnit })}
        </AppText>
      ) : null}
      {review.waist === null ? <AppText variant="caption" color="muted">{t('body.review.addWaist')}</AppText> : null}
    </View>
  )
}
