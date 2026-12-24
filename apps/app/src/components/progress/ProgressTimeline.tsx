import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import {
  displayWeight, formatDay, formatDayInYear, formatNumber, i18n, milestoneOf, sumSessions, useTranslation, weightShort,
  type ProgressSession, type ProgressStats,
} from '@lyftr/shared'
import { haptic } from '../../lib/haptics'
import { semanticInk } from '../../theme/theme'
import { useTheme } from '../../theme/useTheme'
import { AppText, Button, interactive, linkProps } from '../ui'
import { ChevronRight, CloudUpload, Flag, Trophy, type LucideIcon } from '../ui/icons'
import { metricText, minutesText, wholeNumber } from './format'

const PAGE = 8
// A day of many records names the first few and counts the rest..
const NAMED_RECORDS = 3

// "12 sets · 3,400 kg · 52 min", without what the workout does not have.
function factsOf(s: ProgressSession, unit: string): string {
  const sets = sumSessions([s], 'sets')
  const volume = sumSessions([s], 'volume')
  return [
    i18n.t('progress.ranks.sets', { count: sets, n: wholeNumber(sets) }),
    volume > 0 && unit ? `${metricText('volume', volume, unit)} ${weightShort(unit)}` : null,
    s.duration_seconds >= 60 ? minutesText(s.duration_seconds / 60) : null,
  ].filter(Boolean).join(' · ')
}

function Note({ icon: Icon, color, text, label }: { icon: LucideIcon; color: string; text: string; label?: string }) {
  return (
    <View className="mt-1.5 flex-row items-start gap-1.5">
      <View className="mt-0.5"><Icon size={13} color={color} strokeWidth={2.4} /></View>
      <AppText variant="caption" color="primary" className="min-w-0 flex-1" accessibilityLabel={label}>{text}</AppText>
    </View>
  )
}

// Every workout of the period on one line, newest first, with what was reached on it: the records
// and the round-numbered workouts. `stats` is the whole history, which those numbers count from.
export function ProgressTimeline({ stats, sessions, unit }: { stats: ProgressStats; sessions: ProgressSession[]; unit: string }) {
  const { t } = useTranslation()
  const { colors, accent, mode } = useTheme()
  const [shown, setShown] = useState(PAGE)
  const names = new Map(stats.exercises.map((e) => [e.id, e.name]))
  const newest = [...sessions].reverse()
  const visible = newest.slice(0, shown)

  return (
    <View>
      {visible.map((s, i) => {
        const queued = s.id < 0
        const milestone = milestoneOf(stats.sessions, s)
        const records = s.exercises.flatMap((e) => (e.record ? [{ id: e.exercise_id, ...e.record }] : []))
        const facts = factsOf(s, unit)
        const marked = milestone != null || records.length > 0
        const open = () => { haptic.select(); router.navigate(`/workouts/${s.id}`) }
        const body = (
          <>
            <View className="items-center self-stretch" style={{ width: 16 }}>
              <View style={{ width: 2, height: 16, backgroundColor: i === 0 ? 'transparent' : colors.border }} />
              <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: accent, backgroundColor: marked ? accent : 'transparent' }} />
              <View style={{ width: 2, flex: 1, backgroundColor: i === visible.length - 1 ? 'transparent' : colors.border }} />
            </View>
            <View className="min-w-0 flex-1 py-3">
              <AppText variant="caption" color="muted">{`${formatDay(s.day, 'weekdayShort')} ${formatDayInYear(s.day)}`}</AppText>
              <AppText variant="bodySemibold" numberOfLines={2}>{s.name}</AppText>
              <AppText variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>{facts}</AppText>
              {milestone != null ? (
                <Note icon={Flag} color={accent} text={milestone === 1 ? t('progress.timeline.first') : t('progress.timeline.milestone', { n: wholeNumber(milestone) })} />
              ) : null}
              {unit ? records.slice(0, NAMED_RECORDS).map((r) => {
                const said = { name: names.get(r.id) ?? '', before: formatNumber(displayWeight(r.before_lbs, unit)), best: formatNumber(displayWeight(r.best_lbs, unit)), unit: weightShort(unit) }
                return <Note key={r.id} icon={Trophy} color={semanticInk[mode].warning} text={t('progress.timeline.record', said)} label={t('progress.timeline.recordLabel', said)} />
              }) : null}
              {unit && records.length > NAMED_RECORDS ? (
                <AppText variant="caption" color="secondary" className="ml-5 mt-1">{t('progress.timeline.moreRecords', { count: records.length - NAMED_RECORDS })}</AppText>
              ) : null}
              {queued ? <Note icon={CloudUpload} color={colors.txMuted} text={t('progress.timeline.waiting')} /> : null}
            </View>
          </>
        )
        // One still on the phone has no page to open.
        return queued ? <View key={`q${s.started_at}`} className="flex-row gap-3">{body}</View> : (
          <Pressable key={s.id} {...linkProps(`/workouts/${s.id}`, open)}
            className={`flex-row gap-3 rounded-xl active:opacity-70 ${interactive('')}`}>
            {body}
            <View className="self-center"><ChevronRight size={16} color={colors.txMuted} /></View>
          </Pressable>
        )
      })}
      {newest.length > shown ? <Button variant="ghost" title={t('progress.timeline.more')} onPress={() => setShown((n) => n + PAGE * 2)} className="mt-1" /> : null}
    </View>
  )
}
