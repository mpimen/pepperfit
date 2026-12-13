import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../db/seed-exercises'
import type { Exercise, Routine, RoutineExercise } from '../db/types'
import { loggedMuscleSets, loggedRegionSets, rateRoutine, rateWeek, weeklyMuscleHistory } from './rating'
import type { Workout, WorkoutSet } from '../db/types'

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
  it('una rutina bien montada cumple todos los criterios', () => {
    const r = rateRoutine(push, exMap, 'hipertrofia')
    expect(r.verdict.met).toBe(r.verdict.total)
    expect(r.verdict.total).toBeGreaterThan(0)
    expect(r.muscles.Pecho).toBe(7) // 4 press banca + 3 press inclinado
    expect(r.muscles.Tríceps).toBe(3 + 0.5 * (4 + 3 + 3)) // 3 directas + 0,5 × series de press banca, inclinado y militar
  })

  it('sin rangos y con descansos de menos de 60 s hay criterios sin cumplir', () => {
    const bad = routine('bad', [re('db-fly', 8, 60, null), re('cable-crossover', 6, 45, null), re('bench-press', 5, 45, null)])
    const r = rateRoutine(bad, exMap, 'hipertrofia')
    expect(r.verdict.met).toBeLessThan(r.verdict.total)
    const titles = r.findings.filter((f) => f.level !== 'info').map((f) => f.title).join(' | ')
    expect(titles).toMatch(/sin rango/)
    expect(titles).toMatch(/Descansos muy cortos/)
  })

  it('lo que no tiene evidencia (orden, series por sesión) es informativo y no cuenta', () => {
    const odd = routine('odd', [re('db-fly', 8, 120), re('cable-crossover', 6, 120), re('bench-press', 5, 120)])
    const r = rateRoutine(odd, exMap, 'hipertrofia')
    const info = r.findings.filter((f) => f.level === 'info').map((f) => f.title).join(' | ')
    expect(info).toMatch(/Orden/)
    expect(info).toMatch(/Muchas series en una sesión: Pecho/)
    const counted = r.findings.filter((f) => f.level !== 'info').length
    expect(r.verdict.total).toBe(counted)
  })

  it('cada criterio con evidencia explica en qué se basa', () => {
    const bad = routine('bad', [re('bench-press', 3, 30, null)])
    const r = rateRoutine(bad, exMap, 'hipertrofia')
    for (const f of r.findings.filter((x) => x.level === 'warn' || x.level === 'bad')) expect(f.why).toBeTruthy()
  })

  it('el objetivo cambia qué rangos son correctos', () => {
    const highReps = routine('hr', [re('squat', 3, 180, [15, 20])])
    const hip = rateRoutine(highReps, exMap, 'hipertrofia').findings.some((f) => f.title.startsWith('Rangos poco acordes'))
    const str = rateRoutine(highReps, exMap, 'fuerza').findings.some((f) => f.title.startsWith('Rangos poco acordes'))
    expect(hip).toBe(false)
    expect(str).toBe(true)
  })

  it('una rutina vacía no cumple nada', () => {
    const r = rateRoutine(routine('vacia', []), exMap, 'mixto')
    expect(r.verdict).toEqual({ met: 0, total: 1 })
  })
})

describe('rating de la semana', () => {
  it('PPL ×2 cumple más criterios que una sola rutina de empuje', () => {
    const plan = [
      { routineId: 'push', timesPerWeek: 2 },
      { routineId: 'pull', timesPerWeek: 2 },
      { routineId: 'legs', timesPerWeek: 2 },
    ]
    const ppl = rateWeek(plan, [push, pull, legs], exMap, 'hipertrofia')
    const onlyPush = rateWeek([{ routineId: 'push', timesPerWeek: 1 }], [push, pull, legs], exMap, 'hipertrofia')
    expect(ppl.verdict.met).toBeGreaterThan(onlyPush.verdict.met)
    expect(ppl.verdict.total).toBe(onlyPush.verdict.total) // un criterio por músculo principal, igual en ambos
    expect(ppl.sessions).toBe(6)
    expect(onlyPush.findings.some((f) => f.level === 'bad' && f.title.startsWith('Espalda'))).toBe(true)
    expect(ppl.muscles.find((m) => m.muscle === 'Pecho')!.frequency).toBe(2)
  })

  it('frecuencia, empuje/tirón e isquios son informativos y no puntúan', () => {
    const r = rateWeek([{ routineId: 'push', timesPerWeek: 1 }], [push], exMap, 'hipertrofia')
    const info = r.findings.filter((f) => f.level === 'info').map((f) => f.title).join(' | ')
    expect(info).toMatch(/Solo 1 vez por semana/)
    expect(info).toMatch(/Más empuje que tirón/)
  })

  it('plan vacío = todas las rutinas una vez', () => {
    const r = rateWeek([], [push, pull], exMap, 'mixto')
    expect(r.sessions).toBe(2)
  })

  it('sin ninguna sesión no se inventa una nota', () => {
    const r = rateWeek([{ routineId: 'push', timesPerWeek: 0 }], [push], exMap, 'mixto')
    expect(r.verdict).toEqual({ met: 0, total: 0 })
    expect(r.findings[0].level).toBe('info')
  })

  it('reparte por partes del músculo y avisa (sin puntuar) si el pecho superior apenas se trabaja', () => {
    const flat = routine('flat', [re('bench-press', 4), re('chest-press-machine', 4), re('lateral-raise', 3), re('rear-delt-fly', 3)])
    const w = rateWeek([{ routineId: 'flat', timesPerWeek: 1 }], [flat], exMap, 'hipertrofia')
    const chest = w.muscles.find((m) => m.muscle === 'Pecho')!
    expect(chest.regions.find((r) => r.region === 'Pecho superior')!.sets).toBe(0)
    const tip = w.findings.find((f) => f.title.startsWith('Poco trabajo directo'))
    expect(tip?.level).toBe('info')
    expect(tip?.title).toContain('Pecho superior')
    expect(tip?.title).not.toContain('Deltoide lateral')
  })

  it('series hechas: solo de trabajo completadas, en el intervalo, con el mismo reparto que el plan', () => {
    const set = (extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: 's', type: 'normal', weightKg: 80, reps: 8, completed: true, previous: null, ...extra })
    const w = (startedAt: number, sets: WorkoutSet[]): Workout => ({
      id: String(startedAt), routineId: null, name: '', status: 'finished', startedAt, finishedAt: startedAt, notes: '', createdAt: 0, updatedAt: 0,
      exercises: [{ id: 'e', exerciseId: 'bench-press', restSeconds: 90, notes: '', sets }],
    })
    const finished = [w(5, [set(), set(), set({ type: 'warmup' }), set({ completed: false })]), w(50, [set()])]
    const m = loggedMuscleSets(finished, exMap, 0, 10)
    expect(m.Pecho).toBe(2)
    expect(m.Tríceps).toBe(1)
  })
})

describe('partes hechas según el agarre', () => {
  const day = (d: number) => new Date(2026, 11, d, 18).getTime()
  const set = (type: WorkoutSet['type'] = 'normal'): WorkoutSet => ({ id: 's', type, weightKg: 50, reps: 10, completed: true, previous: null })
  const w = (d: number, grip: 'abierto' | 'cerrado'): Workout => ({
    id: 'w' + d, routineId: null, name: '', status: 'finished', startedAt: day(d), finishedAt: day(d), notes: '', createdAt: 0, updatedAt: 0,
    exercises: [{ id: 'e', exerciseId: 'lat-pulldown', grip, restSeconds: 90, notes: '', sets: [set(), set(), set('warmup')] }],
  })

  it('jalón cerrado suma al dorsal y abierto reparte con la espalda alta; el calentamiento no cuenta', () => {
    expect(loggedRegionSets([w(8, 'cerrado')], exMap, 0, Infinity).Dorsal).toBe(2)
    const open = loggedRegionSets([w(8, 'abierto')], exMap, 0, Infinity)
    expect(open['Espalda media']).toBeGreaterThan(0)
    expect((open.Dorsal ?? 0) + (open['Espalda media'] ?? 0)).toBeCloseTo(2)
  })

  it('historial semanal de un músculo, la semana actual al final', () => {
    const h = weeklyMuscleHistory([w(1, 'cerrado'), w(8, 'abierto'), w(9, 'cerrado')], exMap, 'Espalda', 3, day(12))
    expect(h.map((x) => x.sets)).toEqual([0, 2, 4])
    expect(h[2].regions.Dorsal).toBeGreaterThan(h[1].regions.Dorsal ?? 0)
  })
})

describe('la semana valorada son las series apuntadas', () => {
  const s = (type: WorkoutSet['type'] = 'normal'): WorkoutSet => ({ id: 's', type, weightKg: 80, reps: 10, completed: true, previous: null })
  const day = (d: number) => new Date(2026, 11, d, 18).getTime()
  const torso = routine('torso', [re('bench-press', 3)])
  const w = (d: number, extra = false): Workout => ({
    id: 'w' + d, routineId: 'torso', name: '', status: 'finished', startedAt: day(d), finishedAt: day(d), notes: '', createdAt: 0, updatedAt: 0,
    exercises: [
      { id: 'a', exerciseId: 'bench-press', restSeconds: 90, notes: '', sets: [s(), s(), s(), s(), s(), s('warmup')] },
      ...(extra ? [{ id: 'b', exerciseId: 'cable-crossover', restSeconds: 90, notes: '', sets: [s(), s()] }] : []),
    ],
  })

  it('cuenta lo apuntado (series extra y ejercicios añadidos) y coincide con la gráfica de semanas', () => {
    const workouts = [w(1, true), w(3)] // semana del 30 nov
    const rated = rateWeek([], [torso], exMap, 'hipertrofia', { from: day(0), workouts })
    const pecho = rated.muscles.find((m) => m.muscle === 'Pecho')!
    expect(pecho.sets).toBe(12)
    expect(pecho.frequency).toBe(2)
    expect(rated.basis).toBe('logged')
    const hist = weeklyMuscleHistory(workouts, exMap, 'Pecho', 2, day(8))
    expect(hist[0].sets).toBe(pecho.sets)
  })

  it('sin semanas con entrenos valora el plan (plantillas)', () => {
    const rated = rateWeek([{ routineId: 'torso', timesPerWeek: 2 }], [torso], exMap, 'hipertrofia', null)
    expect(rated.basis).toBe('planned')
    expect(rated.muscles.find((m) => m.muscle === 'Pecho')!.sets).toBe(6)
  })
})
