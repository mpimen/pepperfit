import { describe, expect, it } from 'vitest'
import { computeProgression, sessionsWithoutImprovement, type Session } from './progression'

const s = (startedAt: number, sets: [number, number][]): Session => ({
  startedAt,
  sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })),
})

describe('doble progresión', () => {
  it('sin historial: nuevo, sin objetivos', () => {
    const r = computeProgression({ sessions: [], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('new')
    expect(r.targets).toEqual([])
  })

  it('todas las series al tope del rango → sube peso y vuelve al mínimo', () => {
    const r = computeProgression({ sessions: [s(1, [[60, 12], [60, 12], [60, 12]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('increase')
    expect(r.targets).toEqual([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 8 },
    ])
    expect(r.message).toContain('62,5')
  })

  it('no llega al tope → +1 rep por serie, sin pasar del máximo', () => {
    const r = computeProgression({ sessions: [s(1, [[60, 12], [60, 10], [60, 9]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('reps')
    expect(r.targets.map((t) => t.reps)).toEqual([12, 11, 10])
    expect(r.targets.every((t) => t.weightKg === 60)).toBe(true)
  })

  it('por debajo del mínimo → objetivo el mínimo del rango', () => {
    const r = computeProgression({ sessions: [s(1, [[80, 5]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.targets[0]).toEqual({ weightKg: 80, reps: 8 })
  })

  it('3 sesiones sin mejorar el 1RM estimado → estancado', () => {
    const sessions = [s(4, [[60, 8]]), s(3, [[60, 8]]), s(2, [[60, 8]]), s(1, [[60, 9]])]
    expect(sessionsWithoutImprovement(sessions)).toBe(3)
    expect(computeProgression({ sessions, repRange: [8, 12], incrementKg: 2.5 }).kind).toBe('stalled')
  })

  it('4+ sesiones sin mejorar → descarga al ~90 %', () => {
    const sessions = [s(5, [[100, 6]]), s(4, [[100, 6]]), s(3, [[100, 6]]), s(2, [[100, 6]]), s(1, [[100, 7]])]
    const r = computeProgression({ sessions, repRange: [6, 10], incrementKg: 5 })
    expect(r.kind).toBe('deload')
    expect(r.targets[0].weightKg).toBe(90)
  })

  it('si mejora, no está estancado', () => {
    const sessions = [s(3, [[62.5, 8]]), s(2, [[60, 8]]), s(1, [[60, 8]])]
    expect(sessionsWithoutImprovement(sessions)).toBe(0)
  })

  it('peso corporal: al tope propone lastre o variante', () => {
    const r = computeProgression({ sessions: [s(1, [[0, 12], [0, 12]])], repRange: [8, 12], incrementKg: null })
    expect(r.kind).toBe('bodyweight')
    expect(r.targets[0].reps).toBe(13)
  })
})
