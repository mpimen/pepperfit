import { describe, expect, it } from 'vitest'
import type { Workout } from '../db/types'
import { editSet, removeSet } from './workout-edit'

const w: Workout = {
  id: 'w', routineId: null, name: 'T', status: 'finished', startedAt: 1, finishedAt: 2, notes: '', createdAt: 0, updatedAt: 0,
  exercises: [
    { id: 'a', exerciseId: 'bench-press', restSeconds: 90, notes: '', sets: [
      { id: 's1', type: 'normal', weightKg: 800, reps: 8, completed: true, previous: null },
      { id: 's2', type: 'normal', weightKg: 80, reps: 8, completed: true, previous: null },
    ] },
    { id: 'b', exerciseId: 'squat', restSeconds: 90, notes: '', sets: [{ id: 's3', type: 'normal', weightKg: 100, reps: 5, completed: true, previous: null }] },
  ],
}

describe('editar un entreno terminado', () => {
  it('corrige solo la serie indicada y no toca el original', () => {
    const fixed = editSet(w, 'a', 's1', { weightKg: 80 })
    expect(fixed.exercises[0].sets.map((s) => s.weightKg)).toEqual([80, 80])
    expect(w.exercises[0].sets[0].weightKg).toBe(800)
    expect(fixed.exercises[1]).toBe(w.exercises[1])
  })

  it('borrar la última serie de un ejercicio quita el ejercicio', () => {
    expect(removeSet(w, 'a', 's1').exercises[0].sets).toHaveLength(1)
    expect(removeSet(w, 'b', 's3').exercises.map((e) => e.id)).toEqual(['a'])
  })
})
