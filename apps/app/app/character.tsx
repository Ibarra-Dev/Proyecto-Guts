import { Image, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { uiMessage, useTranslation, type CharacterMissionId } from '@lyftr/shared'
import { AppText, Card, ErrorState, Muted, PageHeader, Screen, scrollBleed } from '../src/components/ui'
import { Check, Dumbbell, Flame, Lock, Trophy, type LucideIcon } from '../src/components/ui/icons'
import { ART_RATIO, POLLITO, STAGE_KEYS, stageIndex } from '../src/components/character/art'
import { LevelBar } from '../src/components/character/LevelBar'
import { useCharacter } from '../src/components/character/useCharacter'
import { useTheme } from '../src/theme/useTheme'

const HERO_H = 260
const STEP_H = 72
const MISSION_ICON: Record<CharacterMissionId, LucideIcon> = { days: Flame, record: Trophy, sets: Dumbbell }

export default function CharacterScreen() {
  const { t } = useTranslation()
  const { colors, accent } = useTheme()
  const { character, error, reload } = useCharacter()

  const back = { onPress: () => (router.canGoBack() ? router.back() : router.navigate('/')), label: t('common.goBack') }
  if (!character) {
    return (
      <Screen maxWidth="medium">
        <View className="py-4"><PageHeader back={back} title={t('character.title')} subtitle={t('character.subtitle')} /></View>
        {error ? <ErrorState title={t('character.loadFailed')} message={uiMessage({ key: 'errors.unknown', cause: error })} onRetry={() => { void reload() }} /> : null}
      </Screen>
    )
  }

  const at = stageIndex(character.stage)
  const nextLevel = character.stages[at + 1]
  return (
    <Screen maxWidth="medium">
      <ScrollView style={scrollBleed} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View className="gap-5 py-4">
          <PageHeader back={back} title={t('character.title')} subtitle={t('character.subtitle')} />

          <Card className="gap-4">
            <Image
              source={POLLITO[at]}
              style={{ height: HERO_H, width: HERO_H * ART_RATIO, alignSelf: 'center' }}
              resizeMode="contain"
              accessible
              accessibilityRole="image"
              accessibilityLabel={t(STAGE_KEYS[at])}
            />
            <View className="items-center">
              <AppText variant="title">{t('character.level', { level: character.level })}</AppText>
              <AppText color="secondary">{t(STAGE_KEYS[at])}</AppText>
              <Muted className="text-xs">{t('character.stageLabel', { stage: at + 1, total: POLLITO.length })}</Muted>
            </View>
            <LevelBar character={character} />
            <Muted className="text-xs">{nextLevel ? t('character.nextStage', { level: nextLevel }) : t('character.finalStage')}</Muted>
          </Card>

          <Card className="gap-1">
            <View className="flex-row items-center gap-2">
              <Flame size={18} color={accent} />
              <AppText variant="heading">{t('character.streak.label')}: {t('character.streak.weeks', { count: character.week_streak })}</AppText>
            </View>
            <Muted className="text-xs">{t('character.streak.hint')}</Muted>
          </Card>

          <Card className="gap-4">
            <AppText variant="heading">{t('character.missions.title')}</AppText>
            {character.missions.map((m) => {
              const Icon = m.done ? Check : MISSION_ICON[m.id] ?? Trophy
              return (
                <View key={m.id} className="flex-row items-center gap-3">
                  <View className={`h-10 w-10 items-center justify-center rounded-full ${m.done ? 'bg-primary' : 'bg-surface-muted'}`}>
                    <Icon size={18} color={m.done ? '#ffffff' : colors.txMuted} />
                  </View>
                  <View className="min-w-0 flex-1 gap-1.5">
                    <AppText variant="bodySemibold">{t(`character.missions.${m.id}`)}</AppText>
                    <View className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <View className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }} />
                    </View>
                  </View>
                  <View className="items-end">
                    <AppText variant="caption" color="brand">{t('character.missions.reward', { xp: m.xp })}</AppText>
                    <AppText variant="caption" color="muted" style={{ fontVariant: ['tabular-nums'] }}>{m.done ? t('character.missions.done') : `${m.progress}/${m.target}`}</AppText>
                  </View>
                </View>
              )
            })}
          </Card>

          <Card className="gap-3">
            <AppText variant="heading">{t('character.path')}</AppText>
            {POLLITO.map((art, i) => {
              const locked = i > at
              return (
                <View key={STAGE_KEYS[i]} className="flex-row items-center gap-4">
                  {/* A form not reached yet is only its outline: the surprise is part of the reward. */}
                  <Image source={art} style={{ height: STEP_H, width: STEP_H * ART_RATIO, ...(locked ? { tintColor: colors.border } : {}) }} resizeMode="contain" />
                  <View className="min-w-0 flex-1">
                    <AppText variant="bodySemibold" color={locked ? 'muted' : undefined}>{t(STAGE_KEYS[i])}</AppText>
                    <Muted className="text-xs">{t('character.unlocksAt', { level: character.stages[i] ?? 1 })}</Muted>
                  </View>
                  {locked ? <Lock size={16} color={colors.txMuted} /> : <Check size={18} color={accent} />}
                </View>
              )
            })}
          </Card>
        </View>
      </ScrollView>
    </Screen>
  )
}
