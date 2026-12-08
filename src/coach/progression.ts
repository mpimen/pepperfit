import type { CoachHint, ProgressionKind, SetSuggestion, Workout, WorkoutSet } from '../db/types'
import { formatKg } from '../lib/format'
import { estimate1RM } from '../lib/stats'

type WorkSet = Pick<WorkoutSet, 'weightKg' | 'reps'>

export interface Session {
  startedAt: number
  sets: WorkSet[]
}

export interface ProgressionResult extends CoachHint {
  /** objetivo por serie (vacío si no hay historial) */
  targets: SetSuggestion[]
}

export interface ProgressionInput {
  /** sesiones del ejercicio, de la más reciente a la más antigua (solo series de trabajo completadas) */
  sessions: Session[]
  repRange: [number, number]
  /** null = sin carga externa, solo se progresa en reps */
  incrementKg: number | null
}

/** Sesiones de un ejercicio con sus series de trabajo. La más reciente es la última de la misma rutina, si existe. */
export function exerciseSessions(finishedDesc: Workout[], exerciseId: string, routineId: string | null = null, occurrence = 0): Session[] {
  const sessions: Session[] = []
  for (const w of finishedDesc) {
    const blocks = w.exercises.filter((e) => e.exerciseId === exerciseId)
    const ex = blocks[occurrence] ?? blocks[0]
    if (!ex) continue
    const sets = ex.sets.filter((s) => s.completed && s.type !== 'warmup' && (s.reps ?? 0) > 0)
    if (sets.length === 0) continue
    sessions.push({ startedAt: w.startedAt, sets: sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps })) })
  }
  if (routineId) {
    const idx = finishedDesc.findIndex((w) => w.routineId === routineId && w.exercises.some((e) => e.exerciseId === exerciseId))
    const sameRoutine = idx >= 0 ? sessions.findIndex((s) => s.startedAt === finishedDesc[idx].startedAt) : -1
    if (sameRoutine > 0) {
      const [s] = sessions.splice(sameRoutine, 1)
      sessions.unshift(s)
    }
  }
  return sessions
}

/** Mejor marca de una sesión: 1RM estimado, o reps máximas si no hay carga. */
export function sessionScore(s: Session): number {
  let best = 0
  for (const set of s.sets) {
    const kg = set.weightKg ?? 0
    const reps = set.reps ?? 0
    best = Math.max(best, kg > 0 ? estimate1RM(kg, reps) : reps)
  }
  return best
}

const STALL_SESSIONS = 3
const DELOAD_SESSIONS = 4

/** Nº de sesiones recientes seguidas sin superar la mejor marca anterior a ellas. */
export function sessionsWithoutImprovement(sessions: Session[]): number {
  const scores = sessions.map(sessionScore)
  let n = 0
  for (let i = 0; i < scores.length - 1; i++) {
    const bestBefore = Math.max(...scores.slice(i + 1))
    const bestSince = Math.max(...scores.slice(0, i + 1))
    if (bestSince > bestBefore + 0.01) break
    n = i + 1
  }
  return n
}

function roundTo(x: number, step: number) {
  return Math.round(x / step) * step
}

const kgx = (kg: number | null, reps: number | null) => (kg ? `${formatKg(kg)} kg × ${reps}` : `${reps} reps`)

export function computeProgression({ sessions, repRange, incrementKg }: ProgressionInput): ProgressionResult {
  const [min, max] = repRange
  const last = sessions[0]
  if (!last) {
    return { kind: 'new', message: `Primera vez: elige un peso con el que hagas ${min}–${max} reps`, targets: [] }
  }

  const sets = last.sets
  const workWeight = Math.max(...sets.map((s) => s.weightKg ?? 0))
  const loaded = workWeight > 0 && incrementKg !== null
  const allHit = sets.every((s) => (s.reps ?? 0) >= max)
  const plateau = sessionsWithoutImprovement(sessions)

  const hint = (kind: ProgressionKind, message: string, targets: SetSuggestion[]): ProgressionResult => ({ kind, message, targets })

  if (allHit) {
    if (!loaded) {
      const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: (s.reps ?? 0) + 1 }))
      return hint('bodyweight', `Llegas a ${max}+ reps: añade lastre o una variante más difícil`, targets)
    }
    const next = workWeight + incrementKg
    return hint(
      'increase',
      `↑ Sube a ${formatKg(next)} kg × ${min}`,
      sets.map(() => ({ weightKg: next, reps: min })),
    )
  }

  if (loaded && plateau >= DELOAD_SESSIONS) {
    const w = roundTo(workWeight * 0.9, incrementKg || 2.5)
    return hint(
      'deload',
      `↓ ${plateau} sesiones sin mejorar: descarga a ${formatKg(w)} kg y vuelve a subir`,
      sets.map(() => ({ weightKg: w, reps: max })),
    )
  }

  const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: Math.min(max, Math.max(min, (s.reps ?? 0) + 1)) }))
  if (plateau >= STALL_SESSIONS) {
    return hint('stalled', `Estancado ${plateau} sesiones: mantén ${kgx(workWeight || null, sets[0].reps)} y cuida la técnica`, targets)
  }
  const top = targets[0]
  return hint('reps', `+1 rep: objetivo ${kgx(top.weightKg, top.reps)}`, targets)
}

/** Reparte los objetivos de la última sesión sobre las series de hoy. */
export function targetsForSetCount(targets: SetSuggestion[], n: number): (SetSuggestion | null)[] {
  if (targets.length === 0) return Array.from({ length: n }, () => null)
  return Array.from({ length: n }, (_, i) => targets[Math.min(i, targets.length - 1)])
}

export const KIND_LABEL: Record<ProgressionKind, string> = {
  increase: 'Listo para subir',
  bodyweight: 'Listo para subir',
  reps: 'Progresando',
  stalled: 'Estancado',
  deload: 'Descarga',
  new: 'Nuevo',
}
