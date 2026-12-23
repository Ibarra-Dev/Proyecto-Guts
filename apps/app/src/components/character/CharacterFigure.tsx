import { useCallback, useEffect, useRef, useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { CHARACTER as M, EASE_OUT } from '../../theme/characterMotion'
import { useMotion } from '../../lib/useMotion'
import { ART, ART_RATIO, type Animal } from './art'
import { Sparks } from './Sparks'

interface Props {
  animal: Animal
  /** Index into the animal's five forms. */
  form: number
  height: number
  /** Going up makes him jump and cheer; the first value does not. */
  cheer?: number
  /** Whether a cheer also throws sparks. */
  sparks?: boolean
  label?: string
}

// The character, alive: he breathes and blinks while the screen is on show, and jumps when asked. The three
// pictures of a form lie on each other and only their opacity changes, so nothing loads mid-move.
export function CharacterFigure({ animal, form, height, cheer = 0, sparks = false, label }: Props) {
  const { reduced } = useMotion()
  const art = ART[animal][form]
  const width = height * ART_RATIO
  const breath = useSharedValue(0)
  const shut = useSharedValue(0)
  const pose = useSharedValue(0)
  const y = useSharedValue(0)
  const tall = useSharedValue(1)
  const [burst, setBurst] = useState(0)

  useFocusEffect(useCallback(() => {
    if (reduced) return
    breath.value = withRepeat(withTiming(1, { duration: M.breath.ms, easing: Easing.inOut(Easing.sin) }), -1, true)
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(() => {
        shut.value = withSequence(withTiming(1, { duration: 40 }), withDelay(M.blink.shutMs, withTiming(0, { duration: 60 })))
        next()
      }, M.blink.minMs + Math.random() * (M.blink.maxMs - M.blink.minMs))
    }
    next()
    return () => {
      clearTimeout(timer)
      cancelAnimation(breath)
      breath.value = 0
      shut.value = 0
    }
  }, [reduced, breath, shut]))

  const last = useRef(cheer)
  useEffect(() => {
    if (cheer === last.current) return
    last.current = cheer
    const c = M.cheer
    if (sparks && !reduced) setBurst((n) => n + 1)
    // Asked again while he is up, he starts over from wherever he is.
    pose.value = withSequence(withDelay(reduced ? 0 : c.crouchMs, withTiming(1, { duration: c.poseMs })), withDelay(c.holdMs, withTiming(0, { duration: c.poseMs * 2 })))
    if (reduced) return
    y.value = withDelay(c.crouchMs, withSequence(withTiming(-c.up * height, { duration: c.upMs, easing: EASE_OUT }), withTiming(0, { duration: c.downMs, easing: Easing.in(Easing.quad) })))
    tall.value = withSequence(
      withTiming(1 - c.crouch, { duration: c.crouchMs }),
      withTiming(1 + c.stretch, { duration: c.upMs }),
      withTiming(1, { duration: c.downMs }),
      withTiming(1 - c.squash, { duration: c.squashMs }),
      withSpring(1, c.spring),
    )
  }, [cheer, sparks, reduced, height, pose, y, tall])

  // He stretches from his feet: the picture is moved down by what it lost at the bottom.
  const body = useAnimatedStyle(() => {
    const sy = tall.value * (1 + M.breath.tall * breath.value)
    const sx = (2 - tall.value) * (1 - M.breath.thin * breath.value)
    return { transform: [{ translateY: y.value + (height * (1 - sy)) / 2 }, { scaleX: sx }, { scaleY: sy }] }
  })
  // Rest stays under the cheer until it is solid, or he would thin out between the two.
  const rest = useAnimatedStyle(() => ({ opacity: pose.value < 1 ? 1 : 0 }))
  const lids = useAnimatedStyle(() => ({ opacity: pose.value > 0 ? 0 : shut.value }))
  const up = useAnimatedStyle(() => ({ opacity: pose.value }))
  const size = { width, height }
  return (
    <View style={size} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none">
      <Animated.View style={[size, body]}>
        <Animated.View style={[StyleSheet.absoluteFill, rest]}><Image source={art.rest} style={size} resizeMode="contain" /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, lids]}><Image source={art.shut} style={size} resizeMode="contain" /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, up]}><Image source={art.cheer} style={size} resizeMode="contain" /></Animated.View>
      </Animated.View>
      <Sparks burst={burst} size={height} />
    </View>
  )
}
