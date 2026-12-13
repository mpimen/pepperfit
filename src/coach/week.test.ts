import { describe, expect, it } from 'vitest'
import type { Routine, Workout } from '../db/types'
import { nextRoutine, ratedWeek, weekPlanFor, weekProgress } from './week'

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
  const routines = [routine('A', 4), routine('B', 3), routine('C', 2)]
  const plan = [{ routineId: 'A', timesPerWeek: 2 }, { routineId: 'B', timesPerWeek: 1 }]

  it('cuenta lo hecho desde el lunes sin calentamiento frente a lo planificado (lo que hiciste la última vez)', () => {
    const p = weekProgress([workout('A', 8), workout('B', 3)], routines, plan, now)
    // A: última vez 1 serie efectiva × 2; B: 1 × 1; C (sin entrenos, plantilla) no está en el plan
    expect(p).toMatchObject({ workouts: 1, sessions: 3, doneSets: 1, plannedSets: 3 })
    expect(weekProgress([], routines, plan, now).plannedSets).toBe(11) // sin entrenos: la plantilla
  })

  it('sin semana de referencia: la del plan a la que más sesiones le faltan; a igualdad, la que hace más tiempo', () => {
    expect(nextRoutine(routines, plan, [workout('B', 8)], now)?.routine.id).toBe('A') // A: faltan 2, B: 0
    const p1 = [{ routineId: 'A', timesPerWeek: 1 }, { routineId: 'B', timesPerWeek: 1 }]
    expect(nextRoutine(routines, p1, [workout('A', 7), workout('B', 8)], now)?.routine.id).toBe('A')
  })
  it('sin rutinas con ejercicios no propone nada', () => {
    expect(nextRoutine([{ ...routine('A'), exercises: [] }], [], [], now)).toBeNull()
  })
})

describe('semana de referencia', () => {
  const routines = [routine('Torso'), routine('Pierna'), routine('Brazo')]
  // semana pasada (30 nov – 6 dic; el día 0 = 30 nov): Torso → Pierna → Brazo → Torso
  const last = [workout('Torso', 0), workout('Pierna', 1), workout('Brazo', 3), workout('Torso', 5)]

  it('sigue el orden de la semana pasada', () => {
    expect(nextRoutine(routines, [], [...last, workout('Torso', 7), workout('Pierna', 8)], now)?.routine.id).toBe('Brazo')
  })

  it('si cambias el orden, toca la primera que falta', () => {
    expect(nextRoutine(routines, [], [...last, workout('Pierna', 7)], now)?.routine.id).toBe('Torso')
  })

  it('avisa si hoy ya has entrenado y dice la siguiente', () => {
    const r = nextRoutine(routines, [], [...last, workout('Torso', 7), workout('Pierna', 12)], now)
    expect(r?.trainedToday).toBe(true)
    expect(r?.routine.id).toBe('Brazo')
  })

  it('si la semana pasada no entrenaste, usa la anterior', () => {
    const old = [workout('Brazo', -7), workout('Torso', -5)] // 23 y 25 nov
    expect(nextRoutine(routines, [], old, now)?.routine.id).toBe('Brazo')
  })

  it('sin plan guardado, el plan es la semana de referencia; un plan guardado manda', () => {
    const p = weekPlanFor([], routines, last, now)
    expect(p.source).toBe('reference')
    expect(p.items).toEqual([{ routineId: 'Torso', timesPerWeek: 2 }, { routineId: 'Pierna', timesPerWeek: 1 }, { routineId: 'Brazo', timesPerWeek: 1 }])
    expect(weekPlanFor([{ routineId: 'Torso', timesPerWeek: 3 }], routines, last, now).source).toBe('saved')
    expect(weekPlanFor([], routines, [], now).source).toBe('default')
  })
})

describe('semana que se valora', () => {
  const last = [workout('A', 0), workout('B', 2), workout('A', 4)] // 3 entrenos la semana del 30 nov
  it('la pasada mientras la actual no está completa; la actual en cuanto llevas los mismos entrenos', () => {
    expect(ratedWeek([...last, workout('A', 7)], now)?.current).toBe(false)
    const r = ratedWeek([...last, workout('A', 7), workout('B', 9), workout('A', 11)], now)
    expect(r?.current).toBe(true)
    expect(r?.workouts).toHaveLength(3)
    expect(ratedWeek([], now)).toBeNull()
  })
})
