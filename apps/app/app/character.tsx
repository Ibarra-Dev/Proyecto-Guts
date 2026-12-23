import { useEffect, useState } from 'react'
import { Image, Pressable, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { uiMessage, useTranslation, type CharacterMissionId } from '@lyftr/shared'
import { Alert, AppText, Button, Card, ErrorState, Muted, PageHeader, Screen, scrollBleed } from '../src/components/ui'
import { Check, Dumbbell, Flame, Lock, Trophy, type LucideIcon } from '../src/components/ui/icons'
import { AnimalSheet } from '../src/components/character/AnimalSheet'
import { animalOf, ART, ART_RATIO, FORMS, formName, stageIndex, type Animal } from '../src/components/character/art'
import { CharacterFigure } from '../src/components/character/CharacterFigure'
import { EvolutionScene } from '../src/components/character/EvolutionScene'
import { LevelBar } from '../src/components/character/LevelBar'
import { useCharacter } from '../src/components/character/useCharacter'
import { useGrowth } from '../src/components/character/useGrowth'
import { haptic } from '../src/lib/haptics'
import { useTheme } from '../src/theme/useTheme'

const HERO_H = 290
const STEP_H = 84
const MISSION_ICON: Record<CharacterMissionId, LucideIcon> = { days: Flame, record: Trophy, sets: Dumbbell }

export default function CharacterScreen() {
  const { t } = useTranslation()
  const { colors, accent } = useTheme()
  const { character, error, reload, choose } = useCharacter()
  const { growth, seen, markSeen } = useGrowth(character)
  const [cheer, setCheer] = useState(0)
  const [leveled, setLeveled] = useState(false)
  // The two forms of the evolution on show: a new one, or one he already had and is watched again.
  const [scene, setScene] = useState<{ from: number; to: number } | null>(null)

  const [choosing, setChoosing] = useState(false)
  const [failed, setFailed] = useState(false)

  const animal = animalOf(character?.animal)
  const named = { animal: t(`character.animal.${animal}`) }
  const change = async (next: Animal) => {
    setFailed(false)
    try {
      await choose(next)
      setCheer((n) => n + 1)
    } catch {
      setFailed(true)
    }
  }

  const now = character ? stageIndex(character.stage) : 0
  useEffect(() => {
    if (growth === 'stage' && seen) setScene({ from: stageIndex(seen.stage), to: now })
    if (growth !== 'level') return
    setLeveled(true)
    setCheer((n) => n + 1)
    haptic.success()
    markSeen()
  }, [growth, seen, now, markSeen])
  const closeScene = () => {
    // Kept only once it was watched to the end, so an app closed halfway plays it again.
    if (growth === 'stage') markSeen()
    setScene(null)
    setCheer((n) => n + 1)
  }

  const back = { onPress: () => (router.canGoBack() ? router.back() : router.navigate('/')), label: t('common.goBack') }
  if (!character) {
    return (
      <Screen maxWidth="medium">
        <View className="py-4"><PageHeader back={back} title={t('character.title', named)} subtitle={t('character.subtitle')} /></View>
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
          <PageHeader back={back} title={t('character.title', named)} subtitle={t('character.subtitle')} />

          <Card className="gap-4">
            <Pressable
              testID="character-figure"
              accessibilityRole="button"
              accessibilityLabel={t('character.pet', named)}
              onPress={() => { haptic.tap(); setCheer((n) => n + 1) }}
              style={{ alignSelf: 'center' }}
            >
              {/* While he evolves he is on the scene, not here too with the ending already given away. */}
              <View style={{ opacity: scene ? 0 : 1 }}><CharacterFigure animal={animal} form={at} height={HERO_H} cheer={cheer} sparks={leveled} /></View>
            </Pressable>
            <View className="items-center">
              {leveled && <AppText testID="leveled-up" variant="bodySemibold" color="brand">{t('character.leveledUp')}</AppText>}
              <AppText variant="title">{t('character.level', { level: character.level })}</AppText>
              <AppText color="secondary">{formName(t, animal, at)}</AppText>
              <Muted className="text-xs">{t('character.stageLabel', { stage: at + 1, total: FORMS })}</Muted>
            </View>
            <LevelBar character={character} />
            <Muted className="text-xs">{nextLevel ? t('character.nextStage', { level: nextLevel }) : t('character.finalStage')}</Muted>
            {failed && <Alert variant="error">{t('character.choose.failed')}</Alert>}
            <Button variant="secondary" title={t('character.choose.open')} onPress={() => setChoosing(true)} />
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
            {ART[animal].map((art, i) => {
              const locked = i > at
              const row = (
                <>
                  {/* A form not reached yet is only its outline: the surprise is part of the reward. */}
                  <Image source={art.rest} style={{ height: STEP_H, width: STEP_H * ART_RATIO, ...(locked ? { tintColor: colors.border } : {}) }} resizeMode="contain" />
                  <View className="min-w-0 flex-1">
                    <AppText variant="bodySemibold" color={locked ? 'muted' : undefined}>{formName(t, animal, i)}</AppText>
                    <Muted className="text-xs">{t('character.unlocksAt', { level: character.stages[i] ?? 1 })}</Muted>
                    {!locked && i > 0 && <AppText variant="caption" color="brand">{t('character.evolve.watch')}</AppText>}
                  </View>
                  {locked ? <Lock size={16} color={colors.txMuted} /> : <Check size={18} color={accent} />}
                </>
              )
              return locked || i === 0 ? (
                <View key={i} className="flex-row items-center gap-4">{row}</View>
              ) : (
                <Pressable key={i} testID={`evolution-${i}`} accessibilityRole="button" onPress={() => { haptic.select(); setScene({ from: i - 1, to: i }) }} className="flex-row items-center gap-4 active:opacity-70">
                  {row}
                </Pressable>
              )
            })}
          </Card>
        </View>
      </ScrollView>
      <AnimalSheet open={choosing} value={animal} onSelect={(a) => { void change(a) }} onClose={() => setChoosing(false)} />
      {scene && <EvolutionScene animal={animal} key={`${scene.from}-${scene.to}`} from={scene.from} to={scene.to} onDone={closeScene} />}
    </Screen>
  )
}
