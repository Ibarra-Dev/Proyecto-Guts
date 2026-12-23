import { View } from 'react-native'
import { formatNumber, useTranslation, type Character } from '@lyftr/shared'
import { AppText } from '../ui'

export function LevelBar({ character }: { character: Character }) {
  const { t } = useTranslation()
  const whole = (n: number) => formatNumber(n, { decimals: 0, grouped: true })
  const pct = Math.max(0, Math.min(100, (character.level_xp / character.level_need) * 100))
  return (
    <View className="gap-1.5">
      <View className="h-2.5 overflow-hidden rounded-full bg-surface-muted">
        <View className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </View>
      <AppText variant="caption" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
        {t('character.xp', { have: whole(character.level_xp), need: whole(character.level_need) })}
      </AppText>
    </View>
  )
}
