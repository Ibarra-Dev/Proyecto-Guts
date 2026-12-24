import { View } from 'react-native'
import { palette, useTranslation } from '@lyftr/shared'
import { useTheme } from '../../theme/useTheme'
import { AppText } from '../ui'
import { wholeNumber } from './format'

export interface ShareRow { key: string; label: string; sets: number }

// How the sets split, longest first. One colour: the length is the figure, and the name is beside it.
export function ShareBars({ rows, total }: { rows: ShareRow[]; total: number }) {
  const { t } = useTranslation()
  const { isDark } = useTheme()
  const max = Math.max(1, ...rows.map((r) => r.sets))
  return (
    <View className="gap-3">
      {rows.map((r) => (
        <View key={r.key} accessible className="gap-1.5">
          <View className="flex-row items-baseline justify-between gap-3">
            <AppText variant="bodySemibold" className="min-w-0 flex-1" numberOfLines={2}>{r.label}</AppText>
            <AppText variant="caption" color="secondary" style={{ fontVariant: ['tabular-nums'] }}>
              {t('progress.most.sets', { count: r.sets, n: wholeNumber(r.sets), percent: Math.round((r.sets / Math.max(1, total)) * 100) })}
            </AppText>
          </View>
          <View className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
            <View className="h-full rounded-full" style={{ width: `${(r.sets / max) * 100}%`, backgroundColor: isDark ? palette.brand[400] : palette.brand[600] }} />
          </View>
        </View>
      ))}
    </View>
  )
}
