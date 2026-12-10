import type { CoachHint, ProgressionKind, SetSuggestion, Workout, WorkoutSet } from '../db/types'
import { formatKg } from '../lib/format'
import { estimate1RM, repsAtWeight } from '../lib/stats'

type WorkSet = Pick<WorkoutSet, 'weightKg' | 'reps' | 'rir'>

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
    sessions.push({ startedAt: w.startedAt, sets: sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps, rir: s.rir ?? null })) })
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

/** Mejor marca de una sesión: 1RM estimado, o reps máximas si no hay carga. Si hay RIR, cuenta como reps extra posibles. */
export function sessionScore(s: Session): number {
  let best = 0
  for (const set of s.sets) {
    const kg = set.weightKg ?? 0
    const reps = (set.reps ?? 0) + (set.rir ?? 0)
    best = Math.max(best, kg > 0 ? estimate1RM(kg, reps) : reps)
  }
  return best
}

const STALL_SESSIONS = 3
const STALL_ESCALATE_SESSIONS = 4
/** Salto de peso a partir del cual se avisa de que las reps van a bajar bastante (ACSM: 2–10 %). */
const BIG_JUMP = 0.1
/** Con salto grande se permite llegar a `max` + este nº de reps antes de subir igualmente. */
const EXTRA_REPS_BEFORE_BIG_JUMP = 2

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
  // series claramente fáciles: esfuerzo anotado en todas y con 3+ reps en reserva
  const easy = loaded && !allHit && sets.every((s) => (s.reps ?? 0) >= min && s.rir != null && s.rir >= 3)
  const plateau = sessionsWithoutImprovement(sessions)

  const hint = (kind: ProgressionKind, message: string, targets: SetSuggestion[]): ProgressionResult => ({ kind, message, targets })

  if (allHit && !loaded) {
    const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: (s.reps ?? 0) + 1 }))
    return hint('bodyweight', `Llegas a ${max}+ reps: añade lastre o una variante más difícil`, targets)
  }

  if ((allHit || easy) && loaded) {
    const next = workWeight + incrementKg
    const jump = (next - workWeight) / workWeight
    const topReps = Math.max(...sets.map((s) => s.reps ?? 0))
    // salto > 10 % (mancuernas pequeñas): antes de subir, se suman reps por encima del rango
    if (jump > BIG_JUMP && topReps < max + EXTRA_REPS_BEFORE_BIG_JUMP) {
      const reps = topReps + 1
      return hint(
        'reps',
        `Subir ${formatKg(incrementKg)} kg es un salto del ${Math.round(jump * 100)} %: suma reps (objetivo ${reps}) antes de subir`,
        sets.map((s) => ({ weightKg: s.weightKg, reps })),
      )
    }
    // al subir carga bajan las reps: se estiman con el 1RM de la última sesión en vez de volver al mínimo
    const reps = Math.min(max, Math.max(min, Math.round(repsAtWeight(sessionScore(last), next))))
    return hint('increase', `↑ ${easy ? 'Series fáciles: sube' : 'Sube'} a ${formatKg(next)} kg × ${reps}`, sets.map(() => ({ weightKg: next, reps })))
  }

  // una serie al fallo (RIR 0) no pide +1 rep: se repite el objetivo
  const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: Math.min(max, Math.max(min, (s.reps ?? 0) + (s.rir === 0 ? 0 : 1))) }))
  if (plateau >= STALL_SESSIONS) {
    const tip =
      plateau >= STALL_ESCALATE_SESSIONS
        ? 'cambia a una variante del ejercicio o baja el volumen una semana'
        : 'revisa descanso, sueño y que acabas las series cerca del fallo'
    return hint('stalled', `Estancado ${plateau} sesiones con ${kgx(workWeight || null, sets[0].reps)}: ${tip}`, targets)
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
