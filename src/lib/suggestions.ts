import type { SetSuggestion, Workout } from '../db/types'
import { sameVariant, type Variant } from './variant'

/**
 * Series de la última vez que se hizo un ejercicio con el mismo agarre.
 * Prioridad: misma rutina → cualquier entreno → (si nunca se hizo con ese agarre) cualquier agarre.
 *
 * @param finishedDesc entrenos terminados, ordenados del más reciente al más antiguo
 * @param occurrence si la variante aparece varias veces en el entreno, cuál (0 = primera)
 */
export function previousSetsFor(
  finishedDesc: Workout[],
  variant: Variant,
  routineId: string | null,
  occurrence = 0,
): SetSuggestion[] | null {
  const anyGrip = (e: Variant) => e.exerciseId === variant.exerciseId
  const sameGrip = (e: Variant) => sameVariant(e, variant)
  const passes: [Workout[], (e: Variant) => boolean][] = [
    ...(routineId ? [[finishedDesc.filter((w) => w.routineId === routineId), sameGrip] as [Workout[], (e: Variant) => boolean]] : []),
    [finishedDesc, sameGrip],
    [finishedDesc, anyGrip],
  ]
  for (const [list, match] of passes) {
    for (const w of list) {
      const blocks = w.exercises.filter(match)
      const ex = blocks[occurrence] ?? blocks[0]
      if (ex && ex.sets.length > 0) return ex.sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps }))
    }
  }
  return null
}
