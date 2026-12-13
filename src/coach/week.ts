import type { Routine, WeekPlanItem, Workout } from '../db/types'
import { dayKey, weekStart, weeklyStreak } from '../lib/calendar'
import { effectivePlan, lastSessions, sessionVolume, workingSets } from './rating'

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


/** Esta semana: hecho frente a lo planificado (lo que muestran los anillos de Entrenar y del Entrenador). */
export function weekProgress(finished: Workout[], routines: Routine[], plan: WeekPlanItem[], now: number): WeekProgress {
  const from = weekStart(now)
  const items = effectivePlan(plan, routines)
  const byId = new Map(routines.map((r) => [r.id, r]))
  const sessions = items.reduce((n, p) => n + p.timesPerWeek, 0)
  const thisWeek = finished.filter((w) => w.startedAt >= from)
  const last = lastSessions(finished)
  // lo planificado de cada rutina = lo que hiciste la última vez (sin calentamiento), como en el Entrenador
  const routineSets = (r: Routine | undefined) => (r ? sessionVolume(r, last.get(r.id), new Map()).sets : 0)
  return {
    workouts: thisWeek.length,
    sessions,
    doneSets: thisWeek.reduce((n, w) => n + w.exercises.reduce((k, e) => k + workingSets(e), 0), 0),
    plannedSets: items.reduce((n, p) => n + p.timesPerWeek * routineSets(byId.get(p.routineId)), 0),
    streak: sessions > 0 ? weeklyStreak(finished.map((w) => w.startedAt), sessions, now) : 0,
  }
}

/** Semanas hacia atrás en las que se busca una semana de referencia (por si hubo vacaciones). */
const REFERENCE_LOOKBACK_WEEKS = 4

export interface ReferenceWeek {
  /** lunes de esa semana */
  from: number
  /** sus entrenos terminados, en orden */
  workouts: Workout[]
}

/** La última semana completa (lunes a domingo, antes de la actual) con algún entreno: lo que sueles hacer cada semana. */
export function referenceWeek(finished: Workout[], now: number): ReferenceWeek | null {
  let to = weekStart(now)
  for (let i = 0; i < REFERENCE_LOOKBACK_WEEKS; i++) {
    const from = weekStart(to - 1)
    const workouts = finished.filter((w) => w.startedAt >= from && w.startedAt < to).sort((a, b) => a.startedAt - b.startedAt)
    if (workouts.length) return { from, workouts }
    to = from
  }
  return null
}

export interface RatedWeek extends ReferenceWeek {
  /** es la semana en curso */
  current: boolean
}

/**
 * Semana que valora el Entrenador: la **actual** en cuanto llevas tantos entrenos como en la semana de referencia
 * (ya la has completado); mientras tanto, la última semana completa. Así el número que ves es el de una semana entera
 * y coincide con su barra en la gráfica de semanas.
 */
export function ratedWeek(finished: Workout[], now: number): RatedWeek | null {
  const from = weekStart(now)
  const current = finished.filter((w) => w.startedAt >= from).sort((a, b) => a.startedAt - b.startedAt)
  const ref = referenceWeek(finished, now)
  if (current.length && (!ref || current.length >= ref.workouts.length)) return { from, workouts: current, current: true }
  return ref && { ...ref, current: false }
}

export interface WeekPlan {
  /** plan a usar en todo (anillos, Plan del Entrenador, "Hoy toca"); vacío = cada rutina una vez */
  items: WeekPlanItem[]
  source: 'saved' | 'reference' | 'default'
  /** lunes de la semana de referencia, si el plan sale de ella */
  referenceFrom: number | null
}

/** Plan semanal: el guardado a mano manda; si no hay, lo que hiciste en la semana de referencia; si tampoco, cada rutina una vez. */
export function weekPlanFor(saved: WeekPlanItem[], routines: Routine[], finished: Workout[], now: number): WeekPlan {
  const ids = new Set(routines.map((r) => r.id))
  if (saved.some((p) => ids.has(p.routineId))) return { items: saved, source: 'saved', referenceFrom: null }
  const ref = referenceWeek(finished, now)
  const counts = new Map<string, number>()
  for (const w of ref?.workouts ?? []) if (w.routineId && ids.has(w.routineId)) counts.set(w.routineId, (counts.get(w.routineId) ?? 0) + 1)
  if (ref && counts.size) return { items: routines.map((r) => ({ routineId: r.id, timesPerWeek: counts.get(r.id) ?? 0 })), source: 'reference', referenceFrom: ref.from }
  return { items: [], source: 'default', referenceFrom: null }
}

export interface NextRoutine {
  routine: Routine
  /** inicio del último entreno de esta rutina (null si nunca) */
  lastAt: number | null
  /** ya hay un entreno terminado hoy */
  trainedToday: boolean
}

/**
 * Qué rutina toca. Con semana de referencia, se sigue su orden: cada entreno hecho esta semana tacha su rutina en esa
 * secuencia y toca la primera sin tachar (así da igual que cambies de día). Sin referencia, o con la secuencia ya
 * completa: la del plan a la que más sesiones le faltan y, a igualdad, la del plan que hace más tiempo que no haces.
 */
export function nextRoutine(routines: Routine[], plan: WeekPlanItem[], finished: Workout[], now: number): NextRoutine | null {
  const from = weekStart(now)
  const usable = routines.filter((r) => r.exercises.length > 0)
  if (usable.length === 0) return null
  const byId = new Map(usable.map((r) => [r.id, r]))
  const lastAt = (id: string) => finished.reduce<number | null>((t, w) => (w.routineId === id && (t === null || w.startedAt > t) ? w.startedAt : t), null)
  const today = dayKey(now)
  const trainedToday = finished.some((w) => dayKey(w.startedAt) === today)
  const thisWeek = finished.filter((w) => w.startedAt >= from).sort((a, b) => a.startedAt - b.startedAt)
  const pick = (r: Routine): NextRoutine => ({ routine: r, lastAt: lastAt(r.id), trainedToday })

  const sequence = (referenceWeek(finished, now)?.workouts ?? []).map((w) => w.routineId).filter((id): id is string => !!id && byId.has(id))
  if (sequence.length) {
    const crossed = sequence.map(() => false)
    for (const w of thisWeek) {
      const k = sequence.findIndex((id, j) => !crossed[j] && id === w.routineId)
      if (k >= 0) crossed[k] = true
    }
    const k = crossed.indexOf(false)
    if (k >= 0) return pick(byId.get(sequence[k])!)
  }

  const times = new Map(effectivePlan(plan, routines).map((p) => [p.routineId, p.timesPerWeek]))
  const doneThisWeek = (id: string) => thisWeek.filter((w) => w.routineId === id).length
  const scored = usable.map((r) => ({ routine: r, last: lastAt(r.id), inPlan: times.has(r.id) ? 1 : 0, missing: Math.max(0, (times.get(r.id) ?? 0) - doneThisWeek(r.id)) }))
  // primero lo que falta del plan; luego rutinas del plan; luego la que hace más tiempo que no haces
  scored.sort((a, b) => b.missing - a.missing || b.inPlan - a.inPlan || (a.last ?? -Infinity) - (b.last ?? -Infinity))
  return pick(scored[0].routine)
}
