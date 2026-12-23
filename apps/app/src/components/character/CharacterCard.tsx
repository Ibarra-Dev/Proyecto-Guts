import { Pressable, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from '@lyftr/shared'
import { haptic } from '../../lib/haptics'
import { AppText } from '../ui'
import { Flame } from '../ui/icons'
import { useTheme } from '../../theme/useTheme'
import { animalOf, formName, stageIndex } from './art'
import { CharacterFigure } from './CharacterFigure'
import { LevelBar } from './LevelBar'
import { useCharacter } from './useCharacter'
import { useGrowth } from './useGrowth'

const ART_H = 120

// Home's way into the character. It is an extra: with nothing to show (loading, an older server, no
// network) it takes no room rather than putting an error between a person and their workout.
export function CharacterCard() {
  const { t } = useTranslation()
  const { accent } = useTheme()
  const { character } = useCharacter()
  const { growth, seen, pending } = useGrowth(character)
  if (!character || pending) return null
  // He keeps the form this person knows until they have watched him change.
  const at = stageIndex(growth === 'stage' && seen ? seen.stage : character.stage)
  const animal = animalOf(character.animal)
  return (
    <Pressable
      testID="home-character"
      accessibilityRole="button"
      accessibilityLabel={t('character.open')}
      onPress={() => { haptic.select(); router.push('/character') }}
      className="flex-row items-center gap-3 rounded-[20px] border border-surface-border bg-surface-raised p-[14px] active:scale-[0.99]"
    >
      <CharacterFigure animal={animal} form={at} height={ART_H} />
      <View className="min-w-0 flex-1 gap-2">
        <View>
          <AppText variant="heading">{t('character.level', { level: character.level })}</AppText>
          <AppText variant="caption" color="muted">{formName(t, animal, at)}</AppText>
        </View>
        <LevelBar character={character} />
        {growth !== 'none' ? (
          <AppText testID="home-character-news" variant="caption" color="brand">{t(growth === 'stage' ? 'character.news.stage' : 'character.news.level')}</AppText>
        ) : (
          <View className="flex-row items-center gap-1.5">
            <Flame size={14} color={accent} />
            <AppText variant="caption" color="secondary">{t('character.streak.label')}: {t('character.streak.weeks', { count: character.week_streak })}</AppText>
          </View>
        )}
      </View>
    </Pressable>
  )
}
