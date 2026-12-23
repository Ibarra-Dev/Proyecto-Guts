import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { CHARACTER, EASE_OUT } from '../../theme/characterMotion'
import { HIDDEN } from '../ui/hidden'

const { count, ms, reach } = CHARACTER.sparks
const COLORS = ['#FFC93C', '#FF8A3D', '#F43F5E', '#22D3EE'] as const

function Spark({ i, t, size }: { i: number; t: SharedValue<number>; size: number }) {
  // Set by its number, not by chance, so every burst is even all the way round.
  const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.12
  const far = size * reach * (0.72 + 0.28 * ((i * 7) % 5) / 4)
  const d = 7 + (i % 3) * 4
  const style = useAnimatedStyle(() => ({
    opacity: t.value <= 0 ? 0 : 1 - t.value * t.value,
    transform: [{ translateX: Math.cos(angle) * far * t.value }, { translateY: Math.sin(angle) * far * t.value }, { rotate: `${45 + t.value * 180}deg` }, { scale: 1 - 0.6 * t.value }],
  }))
  return <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: 2, backgroundColor: COLORS[i % COLORS.length] }, style]} />
}

/** One burst from the middle of its parent each time `burst` goes up. */
export function Sparks({ burst, size }: { burst: number; size: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    if (!burst) return
    t.value = 0
    t.value = withTiming(1, { duration: ms, easing: EASE_OUT })
  }, [burst, t])
  if (!burst) return null
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" {...HIDDEN}>
      {Array.from({ length: count }, (_, i) => <Spark key={i} i={i} t={t} size={size} />)}
    </View>
  )
}
