import { Image, Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from '@lyftr/shared'
import { haptic } from '../../lib/haptics'
import { AppText } from '../ui'
import { Flame } from '../ui/icons'
import { useTheme } from '../../theme/useTheme'
import { ART_RATIO, POLLITO, STAGE_KEYS, stageIndex } from './art'
import { LevelBar } from './LevelBar'
import { useCharacter } from './useCharacter'

const ART_H = 112

// Home's way into the character. It is an extra: with nothing to show (loading, an older server, no
// network) it takes no room rather than putting an error between a person and their workout.
export function CharacterCard() {
  const { t } = useTranslation()
  const { accent } = useTheme()
  const { character } = useCharacter()
  if (!character) return null
  const at = stageIndex(character.stage)
  return (
    <Pressable
      testID="home-character"
      accessibilityRole="button"
      accessibilityLabel={t('character.open')}
      onPress={() => { haptic.select(); router.push('/character') }}
      className="flex-row items-center gap-3 rounded-[20px] border border-surface-border bg-surface-raised p-[14px] active:scale-[0.99]"
    >
      <Image source={POLLITO[at]} style={{ height: ART_H, width: ART_H * ART_RATIO }} resizeMode="contain" />
      <View className="min-w-0 flex-1 gap-2">
        <View>
          <AppText variant="heading">{t('character.level', { level: character.level })}</AppText>
          <AppText variant="caption" color="muted">{t(STAGE_KEYS[at])}</AppText>
        </View>
        <LevelBar character={character} />
        <View className="flex-row items-center gap-1.5">
          <Flame size={14} color={accent} />
          <AppText variant="caption" color="secondary">{t('character.streak.label')}: {t('character.streak.weeks', { count: character.week_streak })}</AppText>
        </View>
      </View>
    </Pressable>
  )
}
