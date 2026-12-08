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

export function createDb(name = 'pepperfit'): PepperDB {
  const db = new Dexie(name) as PepperDB
  db.version(1).stores({
    exercises: 'id, name, muscleGroup',
    routines: 'id, name, updatedAt',
    workouts: 'id, routineId, status, startedAt',
    settings: 'key',
  })
  db.on('populate', (tx) => {
    const now = Date.now()
    tx.table('exercises').bulkAdd(
      SEED_EXERCISES.map(([id, name, muscleGroup, equipment]) => ({
        id,
        name,
        muscleGroup,
        equipment,
        isCustom: false,
        createdAt: now,
        updatedAt: now,
      })),
    )
  })
  return db
}

export const db = createDb()
