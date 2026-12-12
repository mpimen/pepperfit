import type { Routine, WeekPlanItem, Workout } from '../db/types'
import { weekStart, weeklyStreak } from '../lib/calendar'
import { effectivePlan } from './rating'

export interface WeekProgress {
  /** entrenos hechos desde el lunes */
  workouts: number
  /** sesiones planificadas por semana */
  sessions: number
  /** series efectivas hechas (sin calentamiento) */
  doneSets: number
  plannedSets: number
  /** semanas seguidas cumpliendo las sesiones */
  streak: number
}

const routineSets = (r: Routine | undefined) => r?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0

/** Esta semana: hecho frente a lo planificado (lo que muestran los anillos de Entrenar y del Entrenador). */
export function weekProgress(finished: Workout[], routines: Routine[], plan: WeekPlanItem[], now: number): WeekProgress {
  const from = weekStart(now)
  const items = effectivePlan(plan, routines)
  const byId = new Map(routines.map((r) => [r.id, r]))
  const sessions = items.reduce((n, p) => n + p.timesPerWeek, 0)
  const thisWeek = finished.filter((w) => w.startedAt >= from)
  return {
    workouts: thisWeek.length,
    sessions,
    doneSets: thisWeek.reduce((n, w) => n + w.exercises.reduce((k, e) => k + e.sets.filter((s) => s.completed && s.type !== 'warmup').length, 0), 0),
    plannedSets: items.reduce((n, p) => n + p.timesPerWeek * routineSets(byId.get(p.routineId)), 0),
    streak: sessions > 0 ? weeklyStreak(finished.map((w) => w.startedAt), sessions, now) : 0,
  }
}

export interface NextRoutine {
  routine: Routine
  /** inicio del último entreno de esta rutina (null si nunca) */
  lastAt: number | null
}

/**
 * Qué rutina toca: la del plan semanal a la que más sesiones le faltan esta semana; a igualdad, la que hace más
 * tiempo que no haces. Si todo el plan está cumplido, la que hace más tiempo que no haces.
 */
export function nextRoutine(routines: Routine[], plan: WeekPlanItem[], finished: Workout[], now: number): NextRoutine | null {
  const from = weekStart(now)
  const usable = routines.filter((r) => r.exercises.length > 0)
  if (usable.length === 0) return null
  const times = new Map(effectivePlan(plan, routines).map((p) => [p.routineId, p.timesPerWeek]))
  const lastAt = (id: string) => finished.reduce<number | null>((t, w) => (w.routineId === id && (t === null || w.startedAt > t) ? w.startedAt : t), null)
  const doneThisWeek = (id: string) => finished.filter((w) => w.routineId === id && w.startedAt >= from).length
  const scored = usable.map((r) => ({ routine: r, lastAt: lastAt(r.id), missing: (times.get(r.id) ?? 0) - doneThisWeek(r.id) }))
  scored.sort((a, b) => Math.max(0, b.missing) - Math.max(0, a.missing) || (a.lastAt ?? -Infinity) - (b.lastAt ?? -Infinity))
  const { routine, lastAt: last } = scored[0]
  return { routine, lastAt: last }
}
