import type { SetSuggestion, Workout } from '../db/types'

/**
 * Series de la última vez que se hizo un ejercicio.
 * Prioridad: última sesión de la misma rutina que lo incluya → última sesión cualquiera que lo incluya.
 *
 * @param finishedDesc entrenos terminados, ordenados del más reciente al más antiguo
 * @param occurrence si el ejercicio aparece varias veces en el entreno, cuál (0 = primera)
 */
export function previousSetsFor(
  finishedDesc: Workout[],
  exerciseId: string,
  routineId: string | null,
  occurrence = 0,
): SetSuggestion[] | null {
  const pick = (w: Workout) => w.exercises.filter((e) => e.exerciseId === exerciseId)[occurrence]

  const candidates = routineId
    ? [finishedDesc.filter((w) => w.routineId === routineId), finishedDesc]
    : [finishedDesc]

  for (const list of candidates) {
    for (const w of list) {
      const ex = pick(w) ?? (occurrence > 0 ? w.exercises.find((e) => e.exerciseId === exerciseId) : undefined)
      if (ex && ex.sets.length > 0) {
        return ex.sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps }))
      }
    }
  }
  return null
}
