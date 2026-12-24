import { useState } from 'react'
import { Platform, View } from 'react-native'
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg'
import { palette } from '@lyftr/shared'
import { haptic } from '../../lib/haptics'
import { useTheme } from '../../theme/useTheme'
import { AppText, ChartTooltip } from '../ui'

export interface ProgressBar {
  value: number
  /** The value as read, unit included. */
  text: string
  /** Under the bar. */
  tick: string
  /** What stretch the bar covers. */
  name: string
}

const WEB = Platform.OS === 'web'
const AXIS = 20
const TOP = 20
const MAX_BAR = 40
const TICK_ROOM = 34
const TICK_FONT = { fontSize: 11, fontFamily: 'PlusJakartaSans_500Medium' }
const FIGURE_FONT = { fontSize: 12, fontFamily: 'PlusJakartaSans_600SemiBold' }

// One bar per week, month or year. The tallest says its figure; the rest are read by touch, hover
// or arrow keys. A stretch without training keeps a stub, so a gap reads as a gap.
export function ProgressChart({ bars, width, height, label }: { bars: ProgressBar[]; width: number; height: number; label: string }) {
  const { colors, isDark } = useTheme()
  const [picked, setPicked] = useState<number | null>(null)
  if (width <= 0 || bars.length === 0) return <View style={{ height }} />
  // The bars can change under a selection when the period does.
  const sel = picked != null && picked < bars.length ? picked : null

  const plot = height - AXIS - TOP
  const slot = width / bars.length
  const bar = Math.min(MAX_BAR, slot - Math.max(2, slot * 0.3))
  const values = bars.map((b) => (Number.isFinite(b.value) ? b.value : 0))
  const max = Math.max(...values)
  const peak = max > 0 ? values.lastIndexOf(max) : -1
  const tall = (v: number) => (max > 0 && v > 0 ? Math.max(4, (v / max) * plot) : 2)
  const x = (i: number) => slot * i + slot / 2
  const y = (i: number) => TOP + plot - tall(values[i])
  const every = Math.max(1, Math.ceil(bars.length / Math.max(1, Math.floor(width / TICK_ROOM))))
  const fill = isDark ? palette.brand[400] : palette.brand[600]
  const marked = sel ?? peak
  // Kept inside the chart: a figure over the first or last bar is wider than the bar.
  const anchor = (i: number, text: string) => {
    const half = (text.length * 6.5) / 2
    return x(i) - half < 0 ? 'start' as const : x(i) + half > width ? 'end' as const : 'middle' as const
  }
  const anchorX = (i: number, text: string) => ({ start: 0, middle: x(i), end: width })[anchor(i, text)]

  return (
    <View>
      <Svg width={width} height={height}>
        <Line x1={0} x2={width} y1={TOP + plot} y2={TOP + plot} stroke={colors.border} strokeWidth={1} />
        {bars.map((b, i) => (
          <Rect key={i} x={x(i) - bar / 2} y={y(i)} width={bar} height={tall(values[i])} rx={values[i] > 0 ? Math.min(4, bar / 2) : 1}
            fill={values[i] > 0 ? fill : colors.txMuted} fillOpacity={sel != null && sel !== i ? 0.4 : 1} />
        ))}
        {bars.map((b, i) => ((bars.length - 1 - i) % every === 0 ? (
          <SvgText key={`t${i}`} x={anchorX(i, b.tick)} y={height - 4} {...TICK_FONT} fill={colors.txMuted} textAnchor={anchor(i, b.tick)}>{b.tick}</SvgText>
        ) : null))}
        {marked >= 0 && !(WEB && sel != null) ? (
          <SvgText x={anchorX(marked, bars[marked].text)} y={y(marked) - 6} {...FIGURE_FONT} fill={colors.txPrimary} textAnchor={anchor(marked, bars[marked].text)}>{bars[marked].text}</SvgText>
        ) : null}
        {WEB ? null : bars.map((_, i) => (
          <Rect key={`h${i}`} x={slot * i} y={0} width={slot} height={height} fill="transparent"
            onPress={() => { haptic.select(); setPicked((c) => (c === i ? null : i)) }} />
        ))}
      </Svg>
      <ChartTooltip label={label} width={width} height={height} selected={sel} onSelect={setPicked}
        points={bars.map((_, i) => ({ x: x(i), y: y(i) }))} describe={(i) => [bars[i].text, bars[i].name]} />
      {sel != null && !WEB ? <AppText variant="caption" color="muted" className="mt-1">{bars[sel].name}</AppText> : null}
    </View>
  )
}
