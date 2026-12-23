import { useCallback, useEffect, useRef, useState } from 'react'
import { Image, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTranslation } from '@lyftr/shared'
import { CHARACTER, EASE_IN_OUT, EASE_OUT, EVOLVED_MS } from '../../theme/characterMotion'
import { haptic } from '../../lib/haptics'
import { useMotion } from '../../lib/useMotion'
import { AppText, Button } from '../ui'
import { HIDDEN } from '../ui/hidden'
import { ART, ART_RATIO, formName, type Animal } from './art'
import { CharacterFigure } from './CharacterFigure'

const M = CHARACTER.evolve
const NIGHT = '#080B14'
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const at = (deg: number) => `${100 + 100 * Math.cos((deg * Math.PI) / 180)} ${100 + 100 * Math.sin((deg * Math.PI) / 180)}`
  return `M100 100 L${at(i * 30)} L${at(i * 30 + 13)} Z`
}).join(' ')

// One form becoming the next: he turns to light, his outline trades places with the one he is about to
// have, faster each time, and after one flash he is there. A tap goes straight to the end.
export function EvolutionScene({ animal, from, to, onDone }: { animal: Animal; from: number; to: number; onDone: () => void }) {
  const { t } = useTranslation()
  const { reduced } = useMotion()
  const { width, height: winH } = useWindowDimensions()
  const h = Math.min(340, winH * 0.42)
  const size = { width: h * ART_RATIO, height: h }
  const glowSize = Math.max(width, h) * 1.5
  const [done, setDone] = useState(false)
  const [cheer, setCheer] = useState(0)

  const white = useSharedValue(0)
  const swap = useSharedValue(0)
  const flash = useSharedValue(0)
  const glow = useSharedValue(0)
  const pop = useSharedValue<number>(M.popFrom)
  const turn = useSharedValue(0)

  const finished = useRef(false)
  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    for (const v of [white, swap]) cancelAnimation(v)
    setDone(true)
    haptic.success()
    glow.value = withTiming(1, { duration: M.reducedMs })
    pop.value = reduced ? 1 : withSpring(1, M.spring)
    flash.value = reduced ? 0 : withTiming(0, { duration: M.flashOutMs, easing: EASE_OUT })
  }, [reduced, white, swap, glow, pop, flash])

  useEffect(() => {
    if (reduced) {
      const id = setTimeout(finish, M.whiteAt)
      return () => clearTimeout(id)
    }
    turn.value = withRepeat(withTiming(1, { duration: M.raysMs, easing: Easing.linear }), -1)
    white.value = withDelay(M.whiteAt, withTiming(1, { duration: M.whiteMs, easing: EASE_IN_OUT }))
    glow.value = withDelay(M.whiteAt, withTiming(0.7, { duration: M.whiteMs + 900, easing: EASE_IN_OUT }))
    swap.value = withDelay(M.swapAt, withSequence(...M.swaps.map((duration, i) => withTiming(i % 2 === 0 ? 1 : 0, { duration, easing: EASE_IN_OUT }))))
    flash.value = withDelay(EVOLVED_MS - M.flashInMs, withTiming(1, { duration: M.flashInMs }))
    const id = setTimeout(finish, EVOLVED_MS)
    return () => { clearTimeout(id); cancelAnimation(turn) }
  }, [reduced, finish, turn, white, glow, swap, flash])

  // He cheers once he is on the screen: a figure ignores the count it is first given.
  useEffect(() => { if (done) setCheer(1) }, [done])

  const oldStyle = useAnimatedStyle(() => ({ opacity: 1 - white.value }))
  const oldWhite = useAnimatedStyle(() => ({ opacity: white.value * (1 - swap.value), transform: [{ scale: 1 + 0.06 * swap.value }] }))
  const newWhite = useAnimatedStyle(() => ({ opacity: white.value * swap.value, transform: [{ scale: 0.94 + 0.06 * swap.value }] }))
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.7 + 0.3 * glow.value }] }))
  const raysStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 360}deg` }] }))
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }))
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))

  return (
    <Modal visible transparent animationType="fade" onRequestClose={done ? onDone : finish} statusBarTranslucent>
      <Pressable testID="evolution" style={{ flex: 1, backgroundColor: NIGHT }} onPress={done ? undefined : finish} accessible={false}>
        <View className="flex-1 items-center justify-center gap-6 overflow-hidden px-6">
          <View style={[size, { alignItems: 'center', justifyContent: 'center' }]}>
            <Animated.View style={[{ position: 'absolute', width: glowSize, height: glowSize }, glowStyle]} pointerEvents="none" {...HIDDEN}>
              {done && (
                <Animated.View style={[StyleSheet.absoluteFill, raysStyle]}>
                  <Svg width="100%" height="100%" viewBox="0 0 200 200"><Path d={RAYS} fill="#FFC93C" opacity={0.1} /></Svg>
                </Animated.View>
              )}
              <Svg width="100%" height="100%" viewBox="0 0 200 200">
                <Defs><RadialGradient id="evolution-glow" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#FFD873" stopOpacity={0.75} /><Stop offset="0.45" stopColor="#FF8A3D" stopOpacity={0.22} /><Stop offset="1" stopColor="#FF8A3D" stopOpacity={0} /></RadialGradient></Defs>
                <Rect width="200" height="200" fill="url(#evolution-glow)" />
              </Svg>
            </Animated.View>
            {done ? (
              <Animated.View style={popStyle}><CharacterFigure animal={animal} form={to} height={h} cheer={cheer} sparks label={formName(t, animal, to)} /></Animated.View>
            ) : (
              <>
                <Animated.View style={[StyleSheet.absoluteFill, oldStyle]}><Image source={ART[animal][from].rest} style={size} resizeMode="contain" /></Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, oldWhite]}><Image source={ART[animal][from].rest} style={[size, { tintColor: '#FFF6DC' }]} resizeMode="contain" /></Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, newWhite]}><Image source={ART[animal][to].rest} style={[size, { tintColor: '#FFF6DC' }]} resizeMode="contain" /></Animated.View>
              </>
            )}
          </View>
          <View className="items-center gap-1" style={{ minHeight: 84 }} accessibilityLiveRegion="polite">
            <AppText variant="title" className="text-center" style={{ color: '#ffffff' }}>{t(done ? 'character.evolve.done' : 'character.evolve.changing', { animal: t(`character.animal.${animal}`) })}</AppText>
            {done && <AppText variant="heading" className="text-center" style={{ color: '#FFC93C' }}>{formName(t, animal, to)}</AppText>}
          </View>
          <View style={{ minHeight: 52, alignSelf: 'stretch', maxWidth: 360, width: '100%', marginHorizontal: 'auto' }}>
            {done && <Button size="pill" title={t('character.evolve.continue')} onPress={onDone} />}
          </View>
        </View>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#ffffff' }, flashStyle]} pointerEvents="none" {...HIDDEN} />
      </Pressable>
    </Modal>
  )
}
