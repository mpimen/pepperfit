import Dexie, { type EntityTable } from 'dexie'
import type { Exercise, Routine, Workout } from './types'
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
}

/** Añade los ejercicios del catálogo que no existan todavía (por id). */
export async function ensureSeedExercises(db: PepperDB) {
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
  // Idempotente: crea el catálogo en una base nueva y añade los ejercicios que falten en una existente
  // (p. ej. máquinas añadidas en una versión posterior). Nunca pisa nombres editados por el usuario.
  db.on('ready', () => ensureSeedExercises(db))
  return db
}

export const db = createDb()
