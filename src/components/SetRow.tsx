import { useEffect, useState } from 'react'
import type { WorkoutSet } from '../db/types'
import { formatKg, formatSet, parseNumber } from '../lib/format'

/** Input numérico que conserva lo que escribes ("82," mientras tecleas) y solo sube el valor parseado. */
export function NumInput({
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

const RIR_OPTIONS = [0, 1, 2, 3]

/** Reps en reserva al acabar la serie (opcional): 0 = al fallo, 3 = "3 o más". */
function RirChips({ value, onChange }: { value: number | null | undefined; onChange: (v: number | null) => void }) {
  return (
    <div className="flex items-center gap-1.5 pb-1.5 pl-11 pt-0.5">
      <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-faint">En reserva</span>
      {RIR_OPTIONS.map((v) => (
        <button
          key={v}
          aria-pressed={value === v}
          aria-label={v === 3 ? '3 o más repeticiones en reserva' : `${v} repeticiones en reserva`}
          className={`h-7 min-w-9 rounded-lg px-2 text-sm font-semibold transition active:scale-90 ${
            value === v ? 'bg-ink text-white' : 'bg-card text-muted ring-1 ring-line'
          }`}
          onClick={() => onChange(value === v ? null : v)}
        >
          {v === 3 ? '3+' : v}
        </button>
      ))}
    </div>
  )
}

export function SetRow({
  set,
  label,
  trackRir,
  onChange,
  onToggle,
  onLabelClick,
}: {
  set: WorkoutSet
  /** número de serie (ignorando calentamientos) */
  label: number
  trackRir: boolean
  onChange: (patch: Partial<WorkoutSet>) => void
  onToggle: () => void
  onLabelClick: () => void
}) {
  const t = TYPE_LABEL[set.type]
  const prev = set.previous
  const hint = set.target ?? prev
  return (
    <div className={`px-3 py-1 transition-colors ${set.completed ? 'bg-done-soft' : ''}`}>
      <div className={SET_GRID}>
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
      {trackRir && set.completed && set.type !== 'warmup' && <RirChips value={set.rir} onChange={(rir) => onChange({ rir })} />}
    </div>
  )
}
