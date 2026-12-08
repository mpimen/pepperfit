import { useEffect, useState } from 'react'
import type { WorkoutSet } from '../db/types'
import { formatKg, formatSet, parseNumber } from '../lib/format'

/** Input numérico que conserva lo que escribes ("82," mientras tecleas) y solo sube el valor parseado. */
function NumInput({
  value,
  placeholder,
  onChange,
  decimal,
  done,
}: {
  value: number | null
  placeholder: string
  onChange: (n: number | null) => void
  decimal?: boolean
  done: boolean
}) {
  const [text, setText] = useState(value === null ? '' : formatKg(value))
  useEffect(() => {
    // sincroniza si el valor cambia desde fuera (p.ej. al marcar ✓ con la sugerencia)
    if (parseNumber(text) !== value) setText(value === null ? '' : formatKg(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return (
    <input
      className={`w-full min-w-0 rounded-lg px-1 py-2 text-center font-semibold tabular-nums outline-none placeholder:font-medium placeholder:text-faint focus:bg-card focus:ring-2 focus:ring-accent ${
        done ? 'bg-transparent' : 'bg-field'
      }`}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="next"
      placeholder={placeholder}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseNumber(e.target.value))
      }}
    />
  )
}

const TYPE_LABEL: Record<WorkoutSet['type'], { short: string; cls: string }> = {
  normal: { short: '', cls: 'text-ink' },
  warmup: { short: 'C', cls: 'text-amber-600' },
  dropset: { short: 'D', cls: 'text-violet-600' },
  failure: { short: 'F', cls: 'text-red-600' },
}

export const SET_GRID = 'grid grid-cols-[2.25rem_1fr_4.5rem_4rem_2.75rem] items-center gap-2'

export function SetRow({
  set,
  label,
  onChange,
  onToggle,
  onLabelClick,
}: {
  set: WorkoutSet
  /** número de serie (ignorando calentamientos) */
  label: number
  onChange: (patch: Partial<WorkoutSet>) => void
  onToggle: () => void
  onLabelClick: () => void
}) {
  const t = TYPE_LABEL[set.type]
  const prev = set.previous
  const hint = set.target ?? prev
  return (
    <div className={`${SET_GRID} px-3 py-1 transition-colors ${set.completed ? 'bg-done-soft' : ''}`}>
      <button className={`py-1.5 text-center font-semibold ${t.cls}`} onClick={onLabelClick}>
        {t.short || label}
      </button>
      <div className="truncate text-center text-[13px] font-medium text-faint">{prev ? formatSet(prev) : '-'}</div>
      <NumInput
        value={set.weightKg}
        placeholder={hint?.weightKg != null ? formatKg(hint.weightKg) : 'kg'}
        onChange={(weightKg) => onChange({ weightKg })}
        decimal
        done={set.completed}
      />
      <NumInput
        value={set.reps}
        placeholder={hint?.reps != null ? String(hint.reps) : 'reps'}
        onChange={(reps) => onChange({ reps: reps === null ? null : Math.round(reps) })}
        done={set.completed}
      />
      <button
        className={`mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-lg font-bold transition active:scale-90 ${
          set.completed ? 'bg-done text-white shadow-sm shadow-done/40' : 'bg-field text-faint'
        }`}
        onClick={onToggle}
        aria-label={set.completed ? 'Desmarcar serie' : 'Completar serie'}
      >
        ✓
      </button>
    </div>
  )
}
