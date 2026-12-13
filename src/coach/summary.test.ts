import { describe, expect, it } from 'vitest'
import type { WeekMuscle, WeekRating } from './rating'
import { nextSteps, type ProgressEntry } from './summary'

const e = (name: string, kind: ProgressEntry['kind']): ProgressEntry => ({ name, routine: 'A', kind, message: `msg ${name}` })
const week = (levels: Partial<Record<string, WeekMuscle['level']>>): WeekRating => ({
  verdict: { met: 0, total: 0 },
  findings: [],
  range: [10, 20],
  sessions: 3,
  basis: 'planned',
  from: null,
  muscles: Object.entries(levels).map(([muscle, level]) => ({ muscle, level, sets: 0, frequency: 0, status: 'low', regions: [] }) as unknown as WeekMuscle),
})

describe('próximos pasos', () => {
  it('prioriza músculos sin series, luego bajar peso, luego subir; máximo 3', () => {
    const steps = nextSteps([e('Press', 'increase'), e('Jalón', 'deload'), e('Curl', 'stalled'), e('Remo', 'increase')], week({ Isquiotibiales: 'bad' }))
    expect(steps.map((s) => s.title)).toEqual(['Faltan series de isquiotibiales', 'Baja el peso en Jalón', 'Sube en Press y Remo'])
  })

  it('agrupa nombres repetidos y resume listas largas', () => {
    const steps = nextSteps(['A', 'B', 'C', 'A'].map((n) => e(n, 'increase')), null)
    expect(steps[0].title).toBe('Sube en A, B y 1 más')
  })

  it('sin nada que hacer, lista vacía', () => {
    expect(nextSteps([e('Press', 'reps')], week({ Pecho: 'good' }))).toEqual([])
  })

  it('avisa si la semana pasada se hizo menos de la mitad de lo planificado en un músculo principal', () => {
    const w = week({ Pecho: 'good', Espalda: 'good' })
    w.muscles.forEach((m) => (m.sets = 10))
    const last = { Pecho: 3, Espalda: 9 } as never
    const steps = nextSteps([], w, 3, last)
    expect(steps[0].title).toBe('La semana pasada hiciste pocas series de pecho')
  })
})
