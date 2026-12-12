import type { Workout, WorkoutSet } from '../db/types'

/** Cambia kg/reps de una serie de un entreno terminado. Devuelve un entreno nuevo (el original no se toca). */
export function editSet(w: Workout, exerciseBlockId: string, setId: string, patch: Pick<Partial<WorkoutSet>, 'weightKg' | 'reps'>): Workout {
  return {
    ...w,
    exercises: w.exercises.map((e) => (e.id === exerciseBlockId ? { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) } : e)),
  }
}

/** Borra una serie; si el ejercicio se queda sin series, también se quita (como al terminar un entreno). */
export function removeSet(w: Workout, exerciseBlockId: string, setId: string): Workout {
  return {
    ...w,
    exercises: w.exercises
      .map((e) => (e.id === exerciseBlockId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e))
      .filter((e) => e.sets.length > 0),
  }
}
