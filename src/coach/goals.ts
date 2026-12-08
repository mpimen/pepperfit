import type { Goal } from '../db/types'

export interface GoalConfig {
  label: string
  /** rango de reps por defecto cuando la rutina no define uno */
  reps: [number, number]
  /** rango aceptable de reps (fuera de él se avisa) */
  repsOk: [number, number]
  /** series semanales ponderadas por músculo */
  weeklySets: [number, number]
  /** descanso recomendado (s) para compuestos / aislamientos */
  restCompound: number
  restIsolation: number
}

export const GOALS: Record<Goal, GoalConfig> = {
  hipertrofia: { label: 'Hipertrofia', reps: [8, 12], repsOk: [5, 20], weeklySets: [10, 20], restCompound: 120, restIsolation: 60 },
  fuerza: { label: 'Fuerza', reps: [3, 6], repsOk: [1, 8], weeklySets: [6, 12], restCompound: 180, restIsolation: 90 },
  mixto: { label: 'Mixto', reps: [6, 10], repsOk: [3, 15], weeklySets: [8, 16], restCompound: 150, restIsolation: 75 },
}

export function repRange(goal: Goal, repsMin: number | null | undefined, repsMax: number | null | undefined): [number, number] {
  const [dMin, dMax] = GOALS[goal].reps
  const min = repsMin ?? (repsMax != null ? Math.min(dMin, repsMax) : dMin)
  const max = repsMax ?? Math.max(dMax, min)
  return [min, Math.max(min, max)]
}
