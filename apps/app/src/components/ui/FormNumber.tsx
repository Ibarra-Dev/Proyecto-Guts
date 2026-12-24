import type { ReactNode } from 'react'
import { sanitizeNumericInput, useNumericText } from '@lyftr/shared'
import { FormField } from './FormPage'
import { Muted } from './Typography'

interface Props {
  label: string
  /** Canonical text ("82.5"), '' for nothing. */
  value: string
  onChange: (v: string) => void
  unit: string
  mode?: 'numeric' | 'decimal'
  error?: string | null
  /** A line under the box, e.g. how to measure it. */
  hint?: ReactNode
  required?: boolean
}

// A labelled number with its unit, on a FormPage.
export function FormNumber({ label, value, onChange, unit, mode = 'numeric', error, hint, required }: Props) {
  const [text, setText] = useNumericText(value)
  return (
    <FormField
      label={label}
      accessibilityLabel={label}
      keyboardType={mode === 'numeric' ? 'number-pad' : 'decimal-pad'}
      value={text}
      maxLength={6}
      required={required}
      onChangeText={(raw) => {
        const v = sanitizeNumericInput(raw, mode)
        setText(v)
        onChange(v)
      }}
      error={error}
      rightSlot={<Muted className="text-xs">{unit}</Muted>}
      footer={hint ? <Muted className="text-xs">{hint}</Muted> : undefined}
    />
  )
}
