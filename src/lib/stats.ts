import type { Workout, WorkoutSet } from '../db/types'
import { sameVariant, type Variant } from './variant'

/** 1RM estimado (Epley). */
export function estimate1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

/** Reps esperables con `weightKg` dado un 1RM estimado (inversa de Epley). */
export function repsAtWeight(e1rm: number, weightKg: number): number {
  if (e1rm <= 0 || weightKg <= 0) return 0
  return Math.max(0, 30 * (e1rm / weightKg - 1))
}

export function setVolume(s: Pick<WorkoutSet, 'weightKg' | 'reps'>): number {
  return (s.weightKg ?? 0) * (s.reps ?? 0)
}

export function workoutVolume(w: Workout): number {
  let total = 0
  for (const e of w.exercises) for (const s of e.sets) if (s.completed && s.type !== 'warmup') total += setVolume(s)
  return total
}

export function workoutSetCount(w: Workout): number {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0)
}

export interface ExerciseBests {
  maxWeight: number
  best1RM: number
  bestSetVolume: number
  maxReps: number
}

/** Mejores marcas de los bloques que cumplen `match` (normalmente la misma variante: ejercicio + agarre). */
export function exerciseBests(finished: Workout[], match: (e: Variant) => boolean, before?: number): ExerciseBests {
  const b: ExerciseBests = { maxWeight: 0, best1RM: 0, bestSetVolume: 0, maxReps: 0 }
  for (const w of finished) {
    if (before !== undefined && w.startedAt >= before) continue
    for (const e of w.exercises) {
      if (!match(e)) continue
      for (const s of e.sets) {
        if (!s.completed || s.type === 'warmup') continue
        const kg = s.weightKg ?? 0
        const reps = s.reps ?? 0
        b.maxWeight = Math.max(b.maxWeight, kg)
        b.maxReps = Math.max(b.maxReps, reps)
        b.best1RM = Math.max(b.best1RM, estimate1RM(kg, reps))
        b.bestSetVolume = Math.max(b.bestSetVolume, kg * reps)
      }
    }
  }
  return b
}

/** Nº de récords personales (peso máx. o 1RM estimado) batidos en un entreno. */
export function countPRs(workout: Workout, allFinished: Workout[]): number {
  let prs = 0
  const seen: Variant[] = []
  for (const e of workout.exercises) {
    if (seen.some((v) => sameVariant(v, e))) continue
    seen.push(e)
    const match = (x: Variant) => sameVariant(x, e)
    const prev = exerciseBests(allFinished, match, workout.startedAt)
    if (prev.maxWeight === 0 && prev.best1RM === 0) continue // primera vez: no cuenta como PR
    const cur = exerciseBests([workout], match)
    if (cur.maxWeight > prev.maxWeight || cur.best1RM > prev.best1RM + 0.01) prs++
  }
  return prs
}

export interface SessionPoint {
  t: number
  /** peso máximo de la sesión (con el peso corporal sumado si se indica) */
  maxWeight: number
  /** mejor 1RM estimado de la sesión */
  e1rm: number
}

/**
 * Evolución por sesión (de la más antigua a la más reciente) de los bloques que cumplen `match`.
 * `extraLoadKg`: peso corporal a sumar en ejercicios de peso corporal (el kg apuntado es lastre o, en negativo, asistencia).
 */
export function sessionPoints(finished: Workout[], match: (e: Variant) => boolean, extraLoadKg = 0): SessionPoint[] {
  const out: SessionPoint[] = []
  for (const w of finished) {
    const sets = w.exercises.filter(match).flatMap((e) => e.sets.filter((s) => s.completed && s.type !== 'warmup' && (s.reps ?? 0) > 0))
    if (sets.length === 0) continue
    const loads = sets.map((s) => ({ kg: (s.weightKg ?? 0) + extraLoadKg, reps: s.reps ?? 0 }))
    out.push({ t: w.startedAt, maxWeight: Math.max(...loads.map((l) => l.kg)), e1rm: Math.max(...loads.map((l) => estimate1RM(l.kg, l.reps))) })
  }
  return out.sort((a, b) => a.t - b.t)
}
