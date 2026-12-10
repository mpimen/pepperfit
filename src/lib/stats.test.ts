import { describe, expect, it } from 'vitest'
import { estimate1RM, repsAtWeight } from './stats'

describe('repsAtWeight', () => {
  it('es la inversa de estimate1RM', () => {
    for (const [kg, reps] of [[80, 10], [60, 8], [100, 5], [40, 15]] as const) {
      expect(repsAtWeight(estimate1RM(kg, reps), kg)).toBeCloseTo(reps, 6)
    }
  })

  it('con más peso salen menos reps, y nunca negativas', () => {
    const e1rm = estimate1RM(80, 10)
    expect(repsAtWeight(e1rm, 82.5)).toBeLessThan(10)
    expect(repsAtWeight(e1rm, 82.5)).toBeGreaterThan(8)
    expect(repsAtWeight(e1rm, e1rm * 2)).toBe(0)
  })

  it('entradas inválidas devuelven 0', () => {
    expect(repsAtWeight(0, 50)).toBe(0)
    expect(repsAtWeight(100, 0)).toBe(0)
  })
})
