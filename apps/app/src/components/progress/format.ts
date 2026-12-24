import { displayVolume, formatDay, formatNumber, i18n, type BucketSize, type ProgressMetric } from '@lyftr/shared'

export const wholeNumber = (n: number) => formatNumber(Math.round(n), { decimals: 0, grouped: true })

// "45 min", "3 h 20 min".
export function minutesText(minutes: number): string {
  const total = Math.round(minutes)
  const h = Math.floor(total / 60)
  return h > 0 ? i18n.t('progress.hours', { h: wholeNumber(h), m: total % 60 }) : i18n.t('common.duration.minutes', { value: total })
}

/** A metric's figure as read, without its unit; volume comes in lbs and leaves in the reader's unit. */
export const metricText = (metric: ProgressMetric, value: number, unit: string): string =>
  metric === 'volume' ? wholeNumber(displayVolume(value, unit)) : metric === 'minutes' ? minutesText(value) : wholeNumber(value)

export const bucketTick = (start: string, size: BucketSize): string =>
  formatDay(start, size === 'week' ? 'numericMonthDay' : size === 'month' ? 'monthShort' : 'year')

export const bucketName = (start: string, size: BucketSize): string =>
  size === 'week' ? i18n.t('progress.trend.week', { date: formatDay(start, 'monthDay') }) : formatDay(start, size === 'month' ? 'monthYearLong' : 'year')
