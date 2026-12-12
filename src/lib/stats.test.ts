import { describe, expect, it } from 'vitest'
import type { Workout, WorkoutSet } from '../db/types'
import { estimate1RM, repsAtWeight, sessionPoints, summarizeWorkout } from './stats'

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

describe('sessionPoints', () => {
  const set = (weightKg: number, reps: number, type: WorkoutSet['type'] = 'normal'): WorkoutSet => ({ id: 's', type, weightKg, reps, completed: true, previous: null })
  const w = (startedAt: number, sets: WorkoutSet[]): Workout => ({
    id: String(startedAt), routineId: null, name: '', status: 'finished', startedAt, finishedAt: startedAt, notes: '', createdAt: 0, updatedAt: 0,
    exercises: [{ id: 'e', exerciseId: 'pull-up', restSeconds: 90, notes: '', sets }],
  })

  it('una entrada por sesión, de la más antigua a la más reciente, sin calentamiento', () => {
    const pts = sessionPoints([w(2, [set(10, 5)]), w(1, [set(100, 1, 'warmup'), set(5, 8)])], (e) => e.exerciseId === 'pull-up')
    expect(pts.map((p) => [p.t, p.maxWeight])).toEqual([[1, 5], [2, 10]])
  })

  it('peso corporal: suma tu peso (y resta la asistencia)', () => {
    const pts = sessionPoints([w(1, [set(-20, 8)])], () => true, 80)
    expect(pts[0].maxWeight).toBe(60)
    expect(pts[0].e1rm).toBeCloseTo(estimate1RM(60, 8))
  })
})

describe('summarizeWorkout', () => {
  const set = (weightKg: number, reps: number): WorkoutSet => ({ id: 's', type: 'normal', weightKg, reps, completed: true, previous: null })
  const w = (id: string, startedAt: number, routineId: string | null, kg: number): Workout => ({
    id, routineId, name: '', status: 'finished', startedAt, finishedAt: startedAt, notes: '', createdAt: 0, updatedAt: 0,
    exercises: [{ id: 'e' + id, exerciseId: 'bench-press', restSeconds: 90, notes: '', sets: [set(kg, 10), set(kg, 10)] }],
  })

  it('compara con la última vez de la misma rutina y lista los récords', () => {
    const all = [w('c', 30, 'A', 88), w('b', 20, 'B', 60), w('a', 10, 'A', 80)]
    const s = summarizeWorkout(all[0], all)
    expect(s.previousVolume).toBe(1600)
    expect(s.volume).toBe(1760)
    expect(s.volumeChangePct).toBeCloseTo(10)
    expect(s.prs).toHaveLength(1)
  })

  it('primera vez de la rutina: sin comparación ni récord', () => {
    const all = [w('a', 10, 'A', 80)]
    const s = summarizeWorkout(all[0], all)
    expect(s.volumeChangePct).toBeNull()
    expect(s.prs).toEqual([])
  })
})
