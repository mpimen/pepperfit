import { describe, expect, it } from 'vitest'
import type { Routine, Workout } from '../db/types'
import { nextRoutine, weekProgress } from './week'

const day = (d: number) => new Date(2026, 11, d, 18).getTime()
const now = day(12) // sábado 12 dic 2026; la semana empieza el lunes 7
const routine = (id: string, sets = 3): Routine => ({
  id, name: id, notes: '', createdAt: 0, updatedAt: 0,
  exercises: [{ id: 'x', exerciseId: 'bench-press', sets, repsMin: 8, repsMax: 12, restSeconds: 90, notes: '' }],
})
const workout = (routineId: string, d: number): Workout => ({
  id: routineId + d, routineId, name: '', status: 'finished', startedAt: day(d), finishedAt: day(d), notes: '', createdAt: 0, updatedAt: 0,
  exercises: [{ id: 'e', exerciseId: 'bench-press', restSeconds: 90, notes: '', sets: [
    { id: 'w', type: 'warmup', weightKg: 40, reps: 8, completed: true, previous: null },
    { id: 'a', type: 'normal', weightKg: 80, reps: 8, completed: true, previous: null },
    { id: 'b', type: 'normal', weightKg: 80, reps: 8, completed: false, previous: null },
  ] }],
})

describe('semana', () => {
  const routines = [routine('A', 4), routine('B', 3)]
  const plan = [{ routineId: 'A', timesPerWeek: 2 }, { routineId: 'B', timesPerWeek: 1 }]

  it('cuenta lo hecho desde el lunes sin calentamiento frente a lo planificado', () => {
    const p = weekProgress([workout('A', 8), workout('B', 3)], routines, plan, now)
    expect(p).toMatchObject({ workouts: 1, sessions: 3, doneSets: 1, plannedSets: 11 })
  })

  it('toca la rutina a la que más sesiones le faltan esta semana', () => {
    expect(nextRoutine(routines, plan, [workout('B', 3)], now)?.routine.id).toBe('A') // A: faltan 2, B: 1
    expect(nextRoutine(routines, plan, [workout('A', 8), workout('A', 10)], now)?.routine.id).toBe('B')
  })

  it('a igualdad, la que hace más tiempo que no haces', () => {
    const p1 = [{ routineId: 'A', timesPerWeek: 1 }, { routineId: 'B', timesPerWeek: 1 }]
    const r = nextRoutine(routines, p1, [workout('A', 3), workout('B', 5)], now)
    expect(r?.routine.id).toBe('A')
    expect(r?.lastAt).toBe(day(3))
  })

  it('sin rutinas con ejercicios no propone nada', () => {
    expect(nextRoutine([{ ...routine('A'), exercises: [] }], [], [], now)).toBeNull()
  })
})
