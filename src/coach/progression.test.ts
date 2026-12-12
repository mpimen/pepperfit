import { describe, expect, it } from 'vitest'
import type { Workout, WorkoutSet } from '../db/types'
import { computeProgression, progressionHistory, sessionsWithoutImprovement, type Session } from './progression'

const s = (startedAt: number, sets: [number, number, number?][]): Session => ({
  startedAt,
  sets: sets.map(([weightKg, reps, rir]) => ({ weightKg, reps, rir: rir ?? null })),
})

describe('doble progresión', () => {
  it('sin historial: nuevo, sin objetivos', () => {
    const r = computeProgression({ sessions: [], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('new')
    expect(r.targets).toEqual([])
  })

  it('todas las series al tope → sube peso y las reps se estiman con el 1RM, no vuelven al mínimo', () => {
    const r = computeProgression({ sessions: [s(1, [[80, 10], [80, 10], [80, 10]])], repRange: [6, 10], incrementKg: 2.5 })
    expect(r.kind).toBe('increase')
    // 1RM ≈ 106,7 → a 82,5 kg salen ≈ 9 reps (antes se proponían 6)
    expect(r.targets).toEqual([
      { weightKg: 82.5, reps: 9 },
      { weightKg: 82.5, reps: 9 },
      { weightKg: 82.5, reps: 9 },
    ])
    expect(r.message).toContain('82,5')
  })

  it('un salto grande (mancuerna pequeña) suma reps por encima del rango antes de subir', () => {
    const r = computeProgression({ sessions: [s(1, [[10, 12], [10, 12]])], repRange: [8, 12], incrementKg: 2 })
    expect(r.kind).toBe('reps')
    expect(r.targets[0]).toEqual({ weightKg: 10, reps: 13 })
    expect(r.message).toContain('salto del 20 %')
    // con 2 reps por encima del tope, sube igualmente
    const up = computeProgression({ sessions: [s(2, [[10, 14], [10, 14]])], repRange: [8, 12], incrementKg: 2 })
    expect(up.kind).toBe('increase')
    expect(up.targets[0].weightKg).toBe(12)
  })

  it('una serie al fallo (RIR 0) repite las reps en vez de pedir +1', () => {
    const r = computeProgression({ sessions: [s(1, [[60, 9, 0], [60, 9, 2]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.targets.map((x) => x.reps)).toEqual([9, 10])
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

  it('estancado nunca baja el peso; con 4+ sesiones sugiere variar o bajar volumen', () => {
    const sessions = [s(5, [[100, 6]]), s(4, [[100, 6]]), s(3, [[100, 6]]), s(2, [[100, 6]]), s(1, [[100, 7]])]
    const r = computeProgression({ sessions, repRange: [6, 10], incrementKg: 5 })
    expect(r.kind).toBe('stalled')
    expect(r.targets.every((x) => x.weightKg === 100)).toBe(true)
    expect(r.message).toContain('variante')
  })

  it('con RIR 3+ en todas las series sube peso aunque no se llegue al tope', () => {
    const r = computeProgression({ sessions: [s(1, [[60, 9, 3], [60, 9, 3], [60, 8, 3]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('increase')
    expect(r.message).toContain('fáciles')
    expect(r.targets[0].weightKg).toBe(62.5)
  })

  it('sin RIR, o con RIR bajo en alguna serie, sigue sumando reps', () => {
    expect(computeProgression({ sessions: [s(1, [[60, 9], [60, 9]])], repRange: [8, 12], incrementKg: 2.5 }).kind).toBe('reps')
    expect(computeProgression({ sessions: [s(1, [[60, 9, 3], [60, 9, 1]])], repRange: [8, 12], incrementKg: 2.5 }).kind).toBe('reps')
  })

  it('el RIR cuenta como reps extra al medir si hubo mejora', () => {
    const sessions = [s(2, [[60, 8, 2]]), s(1, [[60, 8, 0]])]
    expect(sessionsWithoutImprovement(sessions)).toBe(0)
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

  it('por debajo del mínimo del rango: consolidar el peso, sin pedir +1 rep', () => {
    const r = computeProgression({ sessions: [s(2, [[82.5, 7], [82.5, 6]]), s(1, [[80, 10], [80, 10]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('hold')
    expect(r.targets).toEqual([{ weightKg: 82.5, reps: 8 }, { weightKg: 82.5, reps: 8 }])
  })

  it('dos sesiones seguidas sin llegar al mínimo: vuelve al peso anterior', () => {
    const sessions = [s(3, [[82.5, 7]]), s(2, [[82.5, 6]]), s(1, [[80, 10]])]
    const r = computeProgression({ sessions, repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('deload')
    expect(r.targets[0].weightKg).toBe(80)
  })

  it('tope del rango al fallo (RIR 0–1): sube peso empezando por el mínimo del rango', () => {
    const r = computeProgression({ sessions: [s(1, [[80, 12, 0], [80, 12, 1]])], repRange: [8, 12], incrementKg: 2.5 })
    expect(r.kind).toBe('increase')
    expect(r.targets[0]).toEqual({ weightKg: 82.5, reps: 8 })
  })

  it('historial de otra rutina: solo referencia, sin progresión', () => {
    const r = computeProgression({ sessions: [s(1, [[80, 12]])], repRange: [8, 12], incrementKg: 2.5, reference: true })
    expect(r.kind).toBe('new')
    expect(r.targets[0]).toEqual({ weightKg: 80, reps: 12 })
  })
})

describe('historial para progresar', () => {
  const set = (weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({
    id: 'x', type: 'normal', weightKg, reps, completed: true, previous: null, ...extra,
  })
  const w = (startedAt: number, routineId: string | null, sets: WorkoutSet[]): Workout => ({
    id: String(startedAt), routineId, name: '', status: 'finished', startedAt, finishedAt: startedAt, notes: '',
    exercises: [{ id: 'e', exerciseId: 'bench', restSeconds: 90, notes: '', sets }], createdAt: 0, updatedAt: 0,
  })

  it('solo usa la misma rutina; las otras no cuentan', () => {
    const finished = [w(3, 'B', [set(60, 8)]), w(2, 'A', [set(80, 10)]), w(1, 'A', [set(77.5, 10)])]
    const h = progressionHistory(finished, { exerciseId: 'bench' }, 'A')
    expect(h.reference).toBe(false)
    expect(h.sessions.map((x) => x.startedAt)).toEqual([2, 1])
  })

  it('sin sesiones en la rutina: usa cualquier entreno como referencia', () => {
    const h = progressionHistory([w(3, 'B', [set(60, 8)])], { exerciseId: 'bench' }, 'A')
    expect(h.reference).toBe(true)
    expect(h.sessions).toHaveLength(1)
  })

  it('otro agarre no cuenta para progresar; si nunca se hizo con ese agarre, cualquier agarre sirve de referencia', () => {
    const gripped = (startedAt: number, grip: 'abierto' | 'cerrado', kg: number): Workout => {
      const x = w(startedAt, 'A', [set(kg, 10)])
      x.exercises[0].grip = grip
      return x
    }
    const finished = [gripped(3, 'cerrado', 70), gripped(2, 'abierto', 55), gripped(1, 'abierto', 52.5)]
    const open = progressionHistory(finished, { exerciseId: 'bench', grip: 'abierto' }, 'A')
    expect(open.reference).toBe(false)
    expect(open.sessions.map((x) => x.sets[0].weightKg)).toEqual([55, 52.5])
    const neutral = progressionHistory(finished, { exerciseId: 'bench', grip: 'neutro' }, 'A')
    expect(neutral.reference).toBe(true)
    expect(neutral.sessions[0].sets[0].weightKg).toBe(70)
  })

  it('serie al fallo cuenta como RIR 0 y el calentamiento no cuenta', () => {
    const h = progressionHistory([w(1, 'A', [set(40, 10, { type: 'warmup' }), set(80, 8, { type: 'failure' })])], { exerciseId: 'bench' }, 'A')
    expect(h.sessions[0].sets).toEqual([{ weightKg: 80, reps: 8, rir: 0 }])
  })
})
