import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createDb, ensureSeedExercises } from './schema'

describe('corrección del grupo muscular del catálogo', () => {
  it('pasa aductores/encogimientos/hiperextensiones a su músculo sin pisar lo que editaste', async () => {
    const db = createDb('fix-test')
    await db.open()
    await db.exercises.update('hip-adduction', { muscleGroup: 'Cuádriceps' }) // base antigua
    await db.exercises.update('shrug', { muscleGroup: 'Hombros' }) // editado por el usuario
    await ensureSeedExercises(db)
    expect((await db.exercises.get('hip-adduction'))?.muscleGroup).toBe('Aductores')
    expect((await db.exercises.get('shrug'))?.muscleGroup).toBe('Hombros')
    expect((await db.exercises.get('back-extension'))?.muscleGroup).toBe('Lumbar')
    db.close()
  })
})
