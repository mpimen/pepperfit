import type { SetSuggestion, WorkoutSet } from '../db/types'
import { formatKg } from './format'
import { estimate1RM, type ExerciseBests } from './stats'

export type Celebration = { kind: 'pr' | 'better'; text: string }

type DoneSet = Pick<WorkoutSet, 'type' | 'weightKg' | 'reps'>

/** Récord del ejercicio: más peso o más 1RM estimado que todo lo anterior. La primera vez no cuenta. */
export function isPR(set: DoneSet, before: ExerciseBests): boolean {
  if (set.type === 'warmup' || (before.maxWeight === 0 && before.best1RM === 0)) return false
  const kg = set.weightKg ?? 0
  const reps = set.reps ?? 0
  return kg > before.maxWeight || estimate1RM(kg, reps) > before.best1RM + 0.01
}

/**
 * Qué celebrar al marcar una serie. `previous` es la serie equivalente de la última vez (de la misma rutina si existe) y
 * `before` las mejores marcas anteriores del ejercicio, incluidas las series ya hechas hoy.
 */
export function celebrateSet(set: DoneSet, previous: SetSuggestion | null, before: ExerciseBests): Celebration | null {
  if (set.type === 'warmup') return null
  if (isPR(set, before)) return { kind: 'pr', text: '🏆 Nuevo récord' }
  const kg = set.weightKg ?? 0
  const reps = set.reps ?? 0
  const pKg = previous?.weightKg ?? 0
  const pReps = previous?.reps ?? 0
  if (!previous || pReps === 0) return null
  if (kg > pKg && reps >= pReps) return { kind: 'better', text: `+${formatKg(kg - pKg)} kg respecto a la última vez` }
  if (kg === pKg && reps > pReps) return { kind: 'better', text: `+${reps - pReps} rep${reps - pReps > 1 ? 's' : ''} respecto a la última vez` }
  return null
}
