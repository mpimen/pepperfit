import type { CoachHint, ProgressionKind } from '../db/types'

export const KIND_STYLE: Record<ProgressionKind, string> = {
  increase: 'bg-done-soft text-emerald-700',
  bodyweight: 'bg-done-soft text-emerald-700',
  reps: 'bg-sky-50 text-sky-700',
  hold: 'bg-amber-50 text-amber-700',
  stalled: 'bg-amber-50 text-amber-700',
  deload: 'bg-violet-50 text-violet-700',
  new: 'bg-field text-muted',
}

/** Indicación del entrenador bajo el nombre del ejercicio. */
export function CoachPill({ hint, className = 'mx-4 mt-1.5' }: { hint: CoachHint; className?: string }) {
  return (
    <div className={`${className} flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold ${KIND_STYLE[hint.kind]}`}>
      <span aria-hidden>🎯</span>
      <span>{hint.message}</span>
    </div>
  )
}
