import { describe, expect, it } from 'vitest'
import { celebrateSet, isPR } from './celebrate'
import type { ExerciseBests } from './stats'

const bests = (maxWeight: number, best1RM: number): ExerciseBests => ({ maxWeight, best1RM, bestSetVolume: 0, maxReps: 0 })
const set = (weightKg: number, reps: number, type: 'normal' | 'warmup' = 'normal') => ({ type, weightKg, reps })

describe('celebración al marcar una serie', () => {
  it('más peso que nunca → récord', () => {
    expect(celebrateSet(set(82.5, 6), { weightKg: 80, reps: 8 }, bests(80, 101))?.kind).toBe('pr')
  })

  it('primera vez con el ejercicio: nada que celebrar', () => {
    expect(celebrateSet(set(80, 8), null, bests(0, 0))).toBeNull()
    expect(isPR(set(80, 8), bests(0, 0))).toBe(false)
  })

  it('más reps que la última vez con el mismo peso, sin récord → mejora', () => {
    const c = celebrateSet(set(60, 10), { weightKg: 60, reps: 8 }, bests(80, 110))
    expect(c).toEqual({ kind: 'better', text: '+2 reps respecto a la última vez' })
  })

  it('más peso con las mismas reps → mejora', () => {
    expect(celebrateSet(set(62.5, 8), { weightKg: 60, reps: 8 }, bests(80, 110))?.text).toBe('+2,5 kg respecto a la última vez')
  })

  it('igual o peor que la última vez, o calentamiento → nada', () => {
    expect(celebrateSet(set(60, 8), { weightKg: 60, reps: 8 }, bests(80, 110))).toBeNull()
    expect(celebrateSet(set(62.5, 6), { weightKg: 60, reps: 8 }, bests(80, 110))).toBeNull()
    expect(celebrateSet(set(100, 10, 'warmup'), null, bests(80, 110))).toBeNull()
  })
})
