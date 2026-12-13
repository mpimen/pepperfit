import Dexie, { type EntityTable } from 'dexie'
import type { Exercise, ExercisePhoto, MuscleGroup, Routine, Workout } from './types'
import { SEED_EXERCISES } from './seed-exercises'

export interface SettingRow {
  key: string
  value: unknown
}

export type PepperDB = Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  routines: EntityTable<Routine, 'id'>
  workouts: EntityTable<Workout, 'id'>
  settings: EntityTable<SettingRow, 'key'>
  photos: EntityTable<ExercisePhoto, 'exerciseId'>
}

/** Añade los ejercicios del catálogo que no existan todavía (por id). */
/** Grupos musculares corregidos en el catálogo: [id, valor antiguo, valor nuevo]. */
export const SEED_MUSCLE_FIXES: [id: string, from: MuscleGroup, to: MuscleGroup][] = [
  ['hip-adduction', 'Cuádriceps', 'Aductores'],
  ['shrug', 'Espalda', 'Trapecio'],
  ['back-extension', 'Espalda', 'Lumbar'],
  ['back-extension-machine', 'Espalda', 'Lumbar'],
]

export async function ensureSeedExercises(db: PepperDB) {
  // corrige el grupo de ejercicios del catálogo que siguen con el valor antiguo (no pisa los que hayas editado)
  for (const [id, from, to] of SEED_MUSCLE_FIXES) {
    const ex = await db.exercises.get(id)
    if (ex && !ex.isCustom && ex.muscleGroup === from) await db.exercises.update(id, { muscleGroup: to })
  }
  const have = new Set(await db.exercises.toCollection().primaryKeys())
  const now = Date.now()
  const missing = SEED_EXERCISES.filter(([id]) => !have.has(id)).map(([id, name, muscleGroup, equipment]) => ({
    id,
    name,
    muscleGroup,
    equipment,
    isCustom: false,
    createdAt: now,
    updatedAt: now,
  }))
  if (missing.length) await db.exercises.bulkAdd(missing)
}

export function createDb(name = 'pepperfit'): PepperDB {
  const db = new Dexie(name) as PepperDB
  db.version(1).stores({
    exercises: 'id, name, muscleGroup',
    routines: 'id, name, updatedAt',
    workouts: 'id, routineId, status, startedAt',
    settings: 'key',
  })
  // v2: fotos propias de los ejercicios (una por ejercicio). Los datos existentes no cambian.
  db.version(2).stores({ photos: 'exerciseId' })
  // Idempotente: crea el catálogo en una base nueva y añade los ejercicios que falten en una existente
  // (p. ej. máquinas añadidas en una versión posterior). Nunca pisa nombres editados por el usuario.
  db.on('ready', () => ensureSeedExercises(db))
  return db
}

export const db = createDb()
