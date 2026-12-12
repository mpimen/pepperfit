import { describe, expect, it } from 'vitest'
import { restsAfter, supersetPositions, toggleSupersetWithNext } from './superset'
import { warmupSets } from './warmup'

const ex = (supersetId: string | null = null) => ({ supersetId })

describe('superseries', () => {
  it('unir con el siguiente crea la superserie y solo se descansa tras el último', () => {
    const list = toggleSupersetWithNext([ex(), ex(), ex()], 0)
    expect(supersetPositions(list)).toEqual(['first', 'last', null])
    expect([0, 1, 2].map((i) => restsAfter(list, i))).toEqual([false, true, true])
  })

  it('se pueden encadenar tres y separar por el medio', () => {
    let list = toggleSupersetWithNext([ex(), ex(), ex()], 0)
    list = toggleSupersetWithNext(list, 1)
    expect(supersetPositions(list)).toEqual(['first', 'middle', 'last'])
    list = toggleSupersetWithNext(list, 0)
    expect(supersetPositions(list)).toEqual([null, 'first', 'last'])
    expect(list[0].supersetId).toBeNull()
  })

  it('un ejercicio suelto con id (p. ej. tras mover) no cuenta como superserie', () => {
    expect(supersetPositions([ex('a'), ex(), ex('a')])).toEqual([null, null, null])
  })
})

describe('calentamiento', () => {
  it('100 kg con barra: 50, 70, 85 % redondeado a 2,5', () => {
    expect(warmupSets(100, 'Barra', 2.5)).toEqual([
      { weightKg: 50, reps: 8 },
      { weightKg: 70, reps: 5 },
      { weightKg: 85, reps: 3 },
    ])
  })

  it('con barra nunca baja de 20 kg y no repite pesos', () => {
    expect(warmupSets(30, 'Barra', 2.5).map((s) => s.weightKg)).toEqual([20, 22.5])
  })

  it('poco peso: una sola serie; sin peso: ninguna', () => {
    expect(warmupSets(12, 'Mancuernas', 2)).toEqual([{ weightKg: 6, reps: 8 }])
    expect(warmupSets(0, 'Peso corporal', null)).toEqual([])
  })
})
