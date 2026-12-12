import { describe, expect, it } from 'vitest'
import type { Workout, WorkoutSet } from '../db/types'
import { weeklyStreak } from './calendar'
import { platesPerSide } from './plates'
import { repRecords } from './stats'

describe('calculadora de discos', () => {
  it('100 kg con barra de 20: 25 + 15 por lado', () => {
    expect(platesPerSide(100)).toEqual({ perSide: [25, 15], missingKg: 0 })
  })
  it('usa discos pequeños y avisa de lo que no se puede montar', () => {
    expect(platesPerSide(62.5).perSide).toEqual([20, 1.25])
    expect(platesPerSide(61)).toEqual({ perSide: [20], missingKg: 1 })
  })
  it('solo la barra o menos: sin discos', () => {
    expect(platesPerSide(20).perSide).toEqual([])
    expect(platesPerSide(15, 15).perSide).toEqual([])
  })
})

describe('récords por repeticiones', () => {
  const set = (weightKg: number, reps: number, type: WorkoutSet['type'] = 'normal'): WorkoutSet => ({ id: 's', type, weightKg, reps, completed: true, previous: null })
  const w = (t: number, sets: WorkoutSet[]): Workout => ({
    id: String(t), routineId: null, name: '', status: 'finished', startedAt: t, finishedAt: t, notes: '', createdAt: 0, updatedAt: 0,
    exercises: [{ id: 'e', exerciseId: 'bench-press', restSeconds: 90, notes: '', sets }],
  })

  it('una serie de 5 reps también cuenta para 3 y para 1; el calentamiento no', () => {
    const r = repRecords([w(1, [set(100, 5), set(140, 1, 'warmup')]), w(2, [set(110, 3)])], () => true)
    expect(r.map((x) => [x.reps, x.weightKg])).toEqual([[1, 110], [3, 110], [5, 100]])
  })

  it('con igual peso se queda la primera vez que se logró', () => {
    const r = repRecords([w(2, [set(100, 5)]), w(1, [set(100, 5)])], () => true)
    expect(r.find((x) => x.reps === 5)!.t).toBe(1)
  })
})

describe('racha semanal', () => {
  const day = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime()
  const now = day(2026, 11, 12) // sábado 12 dic 2026

  it('cuenta semanas seguidas que cumplen y no se rompe por la semana en curso sin acabar', () => {
    const ts = [day(2026, 11, 1), day(2026, 11, 3), day(2026, 10, 24), day(2026, 10, 26)] // 2 en la semana del 30/11 y 2 en la del 23/11
    expect(weeklyStreak(ts, 2, now)).toBe(2)
  })

  it('suma la semana en curso si ya llegaste, y una semana fallida corta la racha', () => {
    const ts = [day(2026, 11, 8), day(2026, 11, 9), day(2026, 11, 1), day(2026, 11, 3)]
    expect(weeklyStreak(ts, 2, now)).toBe(2) // semana del 7 y semana del 30/11; la del 23/11 falla
    expect(weeklyStreak([], 2, now)).toBe(0)
  })
})

describe('agoLabel', () => {
  it('cuenta días de calendario, no horas', async () => {
    const { agoLabel } = await import('./format')
    const now = new Date(2026, 11, 12, 9).getTime()
    expect(agoLabel(new Date(2026, 11, 12, 8).getTime(), now)).toBe('hoy')
    expect(agoLabel(new Date(2026, 11, 11, 23).getTime(), now)).toBe('ayer')
    expect(agoLabel(new Date(2026, 11, 9, 10).getTime(), now)).toBe('hace 3 días')
  })
})
