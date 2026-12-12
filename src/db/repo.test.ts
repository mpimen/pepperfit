import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './schema'
import { exportAll, finishWorkout, importAll, newRoutineExercise, removeExercisePhoto, saveRoutine, setExercisePhoto, startWorkoutFromRoutine } from './repo'
import type { Workout } from './types'

const BENCH = 'ex-press-banca'
const SQUAT = 'ex-sentadilla'

async function logAndFinish(w: Workout, values: [number, number][][]) {
  const filled: Workout = {
    ...w,
    exercises: w.exercises.map((e, i) => ({
      ...e,
      sets: e.sets.map((s, k) => {
        const v = values[i]?.[k]
        return v ? { ...s, weightKg: v[0], reps: v[1], completed: true } : s
      }),
    })),
  }
  return finishWorkout(filled)
}

describe('sugerencias de la sesión anterior', () => {
  beforeEach(async () => {
    await Promise.all([db.routines.clear(), db.workouts.clear()])
  })

  it('al repetir una rutina, cada serie sugiere kg y reps de la última sesión', async () => {
    const routine = await saveRoutine({
      id: 'r1',
      name: 'Pierna y pecho',
      notes: '',
      exercises: [newRoutineExercise(BENCH, 90), newRoutineExercise(SQUAT, 120)],
    })

    const first = await startWorkoutFromRoutine(routine.id)
    expect(first.exercises[0].sets).toHaveLength(3)
    expect(first.exercises[0].sets.every((s) => s.previous === null)).toBe(true)
    await logAndFinish(first, [
      [[60, 10], [60, 9], [60, 8]],
      [[100, 5], [100, 5], [100, 5]],
    ])

    // Segunda sesión, más reciente, con otros pesos
    const second = await startWorkoutFromRoutine(routine.id)
    await db.workouts.update(second.id, { startedAt: first.startedAt + 1000 })
    await logAndFinish({ ...second, startedAt: first.startedAt + 1000 }, [
      [[62.5, 8], [62.5, 8], [62.5, 7]],
      [[105, 5], [105, 4], [105, 4]],
    ])

    const third = await startWorkoutFromRoutine(routine.id)
    expect(third.exercises[0].sets.map((s) => s.previous)).toEqual([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 7 },
    ])
    expect(third.exercises[1].sets[0].previous).toEqual({ weightKg: 105, reps: 5 })
    // los campos editables empiezan vacíos (la sugerencia se muestra como placeholder)
    expect(third.exercises[0].sets[0].weightKg).toBeNull()
  })

  it('las series no completadas no se guardan al terminar', async () => {
    const routine = await saveRoutine({ id: 'r2', name: 'Pecho', notes: '', exercises: [newRoutineExercise(BENCH, 90)] })
    const w = await startWorkoutFromRoutine(routine.id)
    const done = await logAndFinish(w, [[[50, 10]]])
    expect(done.status).toBe('finished')
    expect(done.exercises[0].sets).toHaveLength(1)
  })

  it('la superserie de la rutina pasa al entreno y los cambios vuelven a la rutina', async () => {
    const a = { ...newRoutineExercise('bench-press', 90), supersetId: 'ss' }
    const b = { ...newRoutineExercise('barbell-row', 90), supersetId: 'ss' }
    const routine = await saveRoutine({ id: 'r-ss', name: 'Torso', notes: '', exercises: [a, b, newRoutineExercise('squat', 120)] })
    const w = await startWorkoutFromRoutine(routine.id)
    expect(w.exercises.map((e) => e.supersetId)).toEqual(['ss', 'ss', null])
    const { routineDiffers } = await import('./repo')
    expect(routineDiffers(routine, w)).toBe(false)
    expect(routineDiffers(routine, { ...w, exercises: w.exercises.map((e) => ({ ...e, supersetId: null })) })).toBe(true)
  })

  it('el entreno terminado guarda la rutina tal como era: editar la rutina o renombrar el ejercicio no lo cambia', async () => {
    const routine = await saveRoutine({
      id: 'r-foto', name: 'Empuje', notes: '',
      exercises: [{ ...newRoutineExercise('bench-press', 90), repsMin: 6, repsMax: 10 }, newRoutineExercise('squat', 120)],
    })
    const w = await startWorkoutFromRoutine(routine.id)
    const done = await logAndFinish(w, [[[80, 8]], [[100, 5]]])
    const benchName = done.exercises[0].name
    expect(benchName).toBeTruthy()
    expect(done.exercises[0]).toMatchObject({ repsMin: 6, repsMax: 10 })

    await saveRoutine({ ...routine, name: 'Otra', exercises: [newRoutineExercise('squat', 60)] })
    await db.exercises.update('bench-press', { name: 'Renombrado' })
    const stored = await db.workouts.get(done.id)
    expect(stored?.name).toBe('Empuje')
    expect(stored?.exercises.map((e) => e.exerciseId)).toEqual(['bench-press', 'squat'])
    expect(stored?.exercises[0].name).toBe(benchName)
  })

  it('tras llegar al tope del rango en todas las series, el siguiente entreno propone subir peso', async () => {
    const routine = await saveRoutine({
      id: 'r3',
      name: 'Press',
      notes: '',
      exercises: [{ ...newRoutineExercise('bench-press', 120), repsMin: 6, repsMax: 10 }],
    })
    const w = await startWorkoutFromRoutine(routine.id)
    expect(w.exercises[0].coach?.kind).toBe('new')
    await logAndFinish(w, [[[80, 10], [80, 10], [80, 10]]])

    const next = await startWorkoutFromRoutine(routine.id)
    expect(next.exercises[0].coach?.kind).toBe('increase')
    expect(next.exercises[0].sets.map((s) => s.target)).toEqual([
      { weightKg: 82.5, reps: 9 },
      { weightKg: 82.5, reps: 9 },
      { weightKg: 82.5, reps: 9 },
    ])
    // "Anterior" sigue mostrando lo que hiciste
    expect(next.exercises[0].sets[0].previous).toEqual({ weightKg: 80, reps: 10 })
  })
})

describe('catálogo de ejercicios', () => {
  it('al abrir una base existente se añaden los del catálogo que faltan, sin pisar lo editado', async () => {
    const { createDb } = await import('./schema')
    const { SEED_EXERCISES } = await import('./seed-exercises')
    const name = 'pepperfit-seed-test'
    const first = createDb(name)
    await first.open()
    expect(await first.exercises.count()).toBe(SEED_EXERCISES.length)

    // simula una base de una versión anterior: falta un ejercicio y otro está renombrado
    await first.exercises.delete('pendulum-squat')
    await first.exercises.update('belt-squat', { name: 'Mi belt squat' })
    first.close()

    const reopened = createDb(name)
    await reopened.open()
    expect(await reopened.exercises.count()).toBe(SEED_EXERCISES.length)
    expect((await reopened.exercises.get('pendulum-squat'))?.name).toBe('Sentadilla pendular')
    expect((await reopened.exercises.get('belt-squat'))?.name).toBe('Mi belt squat')
    reopened.close()
  })

  it('los ids del catálogo son únicos', async () => {
    const { SEED_EXERCISES } = await import('./seed-exercises')
    const ids = SEED_EXERCISES.map(([id]) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('copia de seguridad y fotos propias', () => {
  const png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' })

  it('la copia v2 incluye las fotos propias y se restauran al importar', async () => {
    await setExercisePhoto('bench-press', png)
    const backup = await exportAll()
    expect(backup.version).toBe(2)
    expect(backup.photos).toHaveLength(1)
    expect(backup.photos![0].dataUrl).toMatch(/^data:image\/png;base64,/)

    await removeExercisePhoto('bench-press')
    expect(await db.photos.count()).toBe(0)
    await importAll(JSON.parse(JSON.stringify(backup)))
    const back = await db.photos.get('bench-press')
    expect(back?.blob.type).toBe('image/png')
    expect(back?.blob.size).toBe(png.size)
  })

  it('una copia v1 (sin fotos) se importa y deja las fotos vacías', async () => {
    await setExercisePhoto('squat', png)
    const { photos: _photos, ...rest } = await exportAll()
    await importAll({ ...rest, version: 1 })
    expect(await db.photos.count()).toBe(0)
    expect(await db.exercises.count()).toBeGreaterThan(0)
  })

  it('ignora fotos que no son imágenes válidas o de ejercicios que no existen', async () => {
    const backup = await exportAll()
    backup.photos = [
      { exerciseId: 'bench-press', dataUrl: 'data:text/html;base64,PHNjcmlwdD4=', updatedAt: 1 },
      { exerciseId: 'bench-press', dataUrl: 'javascript:alert(1)', updatedAt: 1 },
      { exerciseId: 'no-existe', dataUrl: 'data:image/png;base64,iVBORw0KGgo=', updatedAt: 1 },
      { exerciseId: 'squat', dataUrl: 'data:image/png;base64,iVBORw0KGgo=', updatedAt: 1 },
    ]
    await importAll(JSON.parse(JSON.stringify(backup)))
    expect((await db.photos.toArray()).map((p) => p.exerciseId)).toEqual(['squat'])
  })

  it('al borrar un ejercicio propio también se borra su foto', async () => {
    await db.exercises.add({ id: 'mio', name: 'Mío', muscleGroup: 'Pecho', equipment: 'Otro', isCustom: true, createdAt: 0, updatedAt: 0 })
    await setExercisePhoto('mio', png)
    const { deleteExercise } = await import('./repo')
    expect(await deleteExercise('mio')).toBe(true)
    expect(await db.photos.get('mio')).toBeUndefined()
  })
})
