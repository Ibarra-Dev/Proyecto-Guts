import { View } from 'react-native'
import { editDrop, removeDrop, useTranslation, type TrackingType } from '@lyftr/shared'
import { IconButton } from '../ui'
import { CornerDownRight, X } from '../ui/icons'
import { Icon } from '../ui/Icon'
import { useTheme } from '../../theme/useTheme'
import { SetFields, type SetField } from './SetFields'

interface DropValue {
  reps: number
  weight: number
}

interface Props<T extends DropValue> {
  drops: T[] | undefined
  /** The exercise's type: a drop asks for the same fields as its set. */
  type: TrackingType
  unit: string
  /** The set the rows sit under, as a sentence says it: "set 2". */
  setName: string
  onChange: (drops: T[]) => void
  /** What a drop's weight shows as, and what a typed one is stored as, when the owner holds lbs. */
  toDisplay?: (weight: number) => number
  fromDisplay?: (weight: number) => number
  compact?: boolean
  /** The set is ticked: the drops read as logged and cannot change. */
  disabled?: boolean
  /** Widths of what stands before and after the fields in the set's own row, so the columns line up. */
  lead: string
  trail: string
  gap?: string
  inputAccessoryViewID?: string
}

// The drops of a drop set, one slim row each under the set they belong to. Every screen that logs
// or plans a set renders these; adding one is in the set's options.
export function DropRows<T extends DropValue>({
  drops, type, unit, setName, onChange, toDisplay = (w) => w, fromDisplay = (w) => w,
  compact = false, disabled = false, lead, trail, gap = 'gap-2', inputAccessoryViewID,
}: Props<T>) {
  const { t } = useTranslation()
  const { accent } = useTheme()
  if (!drops?.length) return null
  // A drop holds reps and weight only, whatever the exercise has been changed to since.
  const fields: TrackingType = type === 'reps' && !drops.some((d) => d.weight > 0) ? 'reps' : 'weight_reps'
  return (
    <>
      {drops.map((drop, i) => {
        const args = { number: i + 1, set: setName }
        return (
          <View key={i} testID="drop-row" className={`mt-1.5 flex-row items-center ${gap}`}>
            <View className={`${lead} items-center`} accessible accessibilityLabel={t('workouts.set.dropNumbered', args)}>
              <Icon icon={CornerDownRight} size={16} color={accent} />
            </View>
            <SetFields
              type={fields}
              variant="row"
              compact={compact}
              unit={unit}
              disabled={disabled}
              value={{ reps: drop.reps, weight: toDisplay(drop.weight) }}
              onChange={(field: SetField, v: number) => {
                if (field === 'reps') onChange(editDrop(drops, i, { reps: v }))
                else if (field === 'weight') onChange(editDrop(drops, i, { weight: fromDisplay(v) }))
              }}
              labels={{ reps: t('workouts.set.dropRepsLabel', args), weight: t('workouts.set.dropWeightLabel', args) }}
              inputAccessoryViewID={inputAccessoryViewID}
            />
            <View className={`${trail} items-center`}>
              {disabled ? null : (
                <IconButton icon={X} label={t('workouts.set.removeDrop', args)} variant="ghost" size="sm" onPress={() => onChange(removeDrop(drops, i))} />
              )}
            </View>
          </View>
        )
      })}
    </>
  )
}
