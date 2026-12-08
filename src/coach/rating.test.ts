import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../db/seed-exercises'
import type { Exercise, Routine, RoutineExercise } from '../db/types'
import { rateRoutine, rateWeek } from './rating'

const exMap = new Map<string, Exercise>(
  SEED_EXERCISES.map(([id, name, muscleGroup, equipment]) => [id, { id, name, muscleGroup, equipment, isCustom: false, createdAt: 0, updatedAt: 0 }]),
)

const re = (exerciseId: string, sets = 3, rest = 120, range: [number, number] | null = [8, 12]): RoutineExercise => ({
  id: exerciseId,
  exerciseId,
  sets,
  repsMin: range?.[0] ?? null,
  repsMax: range?.[1] ?? null,
  restSeconds: rest,
  notes: '',
})
const routine = (id: string, exercises: RoutineExercise[]): Routine => ({ id, name: id, notes: '', exercises, createdAt: 0, updatedAt: 0 })

const push = routine('push', [re('bench-press', 4, 150), re('db-incline-press'), re('overhead-press'), re('lateral-raise', 3, 60), re('triceps-pushdown', 3, 60)])
const pull = routine('pull', [re('pull-up', 4, 150), re('barbell-row'), re('face-pull', 3, 60), re('barbell-curl', 3, 60), re('hammer-curl', 3, 60)])
const legs = routine('legs', [re('squat', 4, 180), re('romanian-deadlift'), re('leg-press'), re('lying-leg-curl', 3, 60), re('hip-thrust'), re('standing-calf-raise', 3, 60)])

describe('rating de rutina', () => {
  it('una rutina bien montada puntúa alto', () => {
    const r = rateRoutine(push, exMap, 'hipertrofia')
    expect(r.score).toBeGreaterThanOrEqual(85)
    expect(r.muscles.Pecho).toBe(7) // 4 press banca + 3 press inclinado
    expect(r.muscles.Tríceps).toBe(3 + 0.5 * (4 + 3 + 3)) // 3 directas + 0,5 × series de press banca, inclinado y militar
  })

  it('mal orden, sin rangos, descansos cortos y exceso de series bajan la nota', () => {
    const bad = routine('bad', [
      re('db-fly', 8, 60, null),
      re('cable-crossover', 6, 60, null),
      re('bench-press', 5, 45, null),
    ])
    const r = rateRoutine(bad, exMap, 'hipertrofia')
    expect(r.score).toBeLessThan(70)
    const titles = r.findings.map((f) => f.title).join(' | ')
    expect(titles).toMatch(/Orden mejorable/)
    expect(titles).toMatch(/sin rango/)
    expect(titles).toMatch(/Descanso corto/)
    expect(titles).toMatch(/Demasiadas series en una sesión: Pecho/)
  })

  it('el objetivo cambia qué rangos son correctos', () => {
    const highReps = routine('hr', [re('squat', 3, 180, [15, 20])])
    const hip = rateRoutine(highReps, exMap, 'hipertrofia').findings.some((f) => f.title.startsWith('Rangos poco acordes'))
    const str = rateRoutine(highReps, exMap, 'fuerza').findings.some((f) => f.title.startsWith('Rangos poco acordes'))
    expect(hip).toBe(false)
    expect(str).toBe(true)
  })
})

describe('rating de la semana', () => {
  it('PPL ×2 es mejor que una sola rutina de empuje', () => {
    const plan = [
      { routineId: 'push', timesPerWeek: 2 },
      { routineId: 'pull', timesPerWeek: 2 },
      { routineId: 'legs', timesPerWeek: 2 },
    ]
    const ppl = rateWeek(plan, [push, pull, legs], exMap, 'hipertrofia')
    const onlyPush = rateWeek([{ routineId: 'push', timesPerWeek: 1 }], [push, pull, legs], exMap, 'hipertrofia')
    expect(ppl.score).toBeGreaterThan(onlyPush.score)
    expect(ppl.sessions).toBe(6)
    expect(onlyPush.findings.some((f) => f.level === 'bad' && f.title.startsWith('Espalda'))).toBe(true)
    expect(ppl.muscles.find((m) => m.muscle === 'Pecho')!.frequency).toBe(2)
  })

  it('plan vacío = todas las rutinas una vez', () => {
    const r = rateWeek([], [push, pull], exMap, 'mixto')
    expect(r.sessions).toBe(2)
  })
})
