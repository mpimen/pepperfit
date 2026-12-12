import type { CoachHint, ProgressionKind, SetSuggestion, Workout, WorkoutSet } from '../db/types'
import { formatKg } from '../lib/format'
import { estimate1RM, repsAtWeight } from '../lib/stats'
import { sameVariant, type Variant } from '../lib/variant'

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
  /** las sesiones son de otra rutina o de un entreno libre: sirven de referencia, pero no para progresar */
  reference?: boolean
}

type Match = (e: Variant) => boolean

/** Sesiones de un ejercicio con sus series de trabajo, en el orden de `finishedDesc`. Una serie al fallo cuenta como RIR 0. */
export function exerciseSessions(finishedDesc: Workout[], match: Match, occurrence = 0): Session[] {
  const sessions: Session[] = []
  for (const w of finishedDesc) {
    const blocks = w.exercises.filter(match)
    const ex = blocks[occurrence] ?? blocks[0]
    if (!ex) continue
    const sets = ex.sets.filter((s) => s.completed && s.type !== 'warmup' && (s.reps ?? 0) > 0)
    if (sets.length === 0) continue
    sessions.push({
      startedAt: w.startedAt,
      sets: sets.map((s) => ({ weightKg: s.weightKg, reps: s.reps, rir: s.type === 'failure' ? 0 : (s.rir ?? null) })),
    })
  }
  return sessions
}

/**
 * Historial con el que progresar. Solo cuenta la misma rutina y el mismo agarre: en otra rutina el ejercicio puede ir en
 * otro orden o con otra fatiga, así que no se puede exigir el mismo peso. Si no hay sesiones así, se devuelven las de
 * cualquier entreno (mismo agarre o, si no, cualquiera) como simple referencia.
 */
export function progressionHistory(
  finishedDesc: Workout[],
  variant: Variant,
  routineId: string | null,
  occurrence = 0,
): Pick<ProgressionInput, 'sessions' | 'reference'> {
  const same: Match = (e) => sameVariant(e, variant)
  if (routineId) {
    const own = exerciseSessions(
      finishedDesc.filter((w) => w.routineId === routineId),
      same,
      occurrence,
    )
    if (own.length > 0) return { sessions: own, reference: false }
  }
  const sessions = exerciseSessions(finishedDesc, same, occurrence)
  if (sessions.length > 0) return { sessions, reference: true }
  return { sessions: exerciseSessions(finishedDesc, (e) => e.exerciseId === variant.exerciseId, occurrence), reference: true }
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
/** Sesiones seguidas sin llegar al mínimo del rango con el mismo peso antes de proponer volver al peso anterior. */
const FAILS_BEFORE_LOWER = 2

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

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const topWeight = (s: Session) => Math.max(...s.sets.map((x) => x.weightKg ?? 0))

export function computeProgression({ sessions, repRange, incrementKg, reference = false }: ProgressionInput): ProgressionResult {
  const [min, max] = repRange
  const last = sessions[0]
  if (!last) {
    return { kind: 'new', message: `Primera vez: elige un peso con el que hagas ${min}–${max} reps`, targets: [] }
  }

  const sets = last.sets
  const hint = (kind: ProgressionKind, message: string, targets: SetSuggestion[]): ProgressionResult => ({ kind, message, targets })

  if (reference) {
    const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: clamp(s.reps ?? 0, min, max) }))
    return hint('new', `Aún no lo has hecho en esta rutina. Referencia de otro entreno: ${kgx(sets[0].weightKg, sets[0].reps)}`, targets)
  }

  const workWeight = topWeight(last)
  const loaded = workWeight > 0 && incrementKg !== null
  const allHit = sets.every((s) => (s.reps ?? 0) >= max)
  // series claramente fáciles: esfuerzo anotado en todas y con 3+ reps en reserva
  const easy = loaded && !allHit && sets.every((s) => (s.reps ?? 0) >= min && s.rir != null && s.rir >= 3)
  const plateau = sessionsWithoutImprovement(sessions)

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
    // si llegaste al tope al fallo o casi (RIR ≤ 1 anotado en todas), con más peso se empieza por el mínimo del rango
    const nearFailure = sets.every((s) => s.rir != null && s.rir <= 1)
    const reps = nearFailure ? min : clamp(Math.round(repsAtWeight(sessionScore(last), next)), min, max)
    return hint('increase', `↑ ${easy ? 'Series fáciles: sube' : 'Sube'} a ${formatKg(next)} kg × ${reps}`, sets.map(() => ({ weightKg: next, reps })))
  }

  // no llega al mínimo del rango con este peso: no tiene sentido pedir más reps
  const failStreak = loaded ? countWhile(sessions, (s) => topWeight(s) === workWeight && s.sets.some((x) => (x.reps ?? 0) < min)) : 0
  if (failStreak >= FAILS_BEFORE_LOWER) {
    const prevWeight = sessions.map(topWeight).find((w) => w > 0 && w < workWeight)
    const lower = prevWeight ?? workWeight - (incrementKg ?? 0)
    if (lower > 0) {
      const reps = clamp(Math.round(repsAtWeight(sessionScore(last), lower)), min, max)
      return hint(
        'deload',
        `${failStreak} sesiones sin llegar a ${min} reps con ${formatKg(workWeight)} kg: vuelve a ${formatKg(lower)} kg × ${reps} y sube de nuevo cuando completes el rango`,
        sets.map(() => ({ weightKg: lower, reps })),
      )
    }
  }
  if (failStreak > 0) {
    const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: clamp(s.reps ?? 0, min, max) }))
    return hint('hold', `Consolida ${formatKg(workWeight)} kg: repite el peso y busca al menos ${min} reps en cada serie`, targets)
  }

  // una serie al fallo (RIR 0) no pide +1 rep: se repite el objetivo
  const targets = sets.map((s) => ({ weightKg: s.weightKg, reps: clamp((s.reps ?? 0) + (s.rir === 0 ? 0 : 1), min, max) }))
  if (plateau >= STALL_SESSIONS) {
    const tip =
      plateau >= STALL_ESCALATE_SESSIONS
        ? 'prueba otra variante o agarre, o quita una serie durante una semana'
        : 'mantén el peso y revisa descanso, sueño y que acabas las series cerca del fallo'
    return hint('stalled', `Estancado ${plateau} sesiones con ${kgx(workWeight || null, sets[0].reps)}: ${tip}`, targets)
  }
  const top = targets[0]
  return hint('reps', `+1 rep: objetivo ${kgx(top.weightKg, top.reps)}`, targets)
}

function countWhile<T>(list: T[], pred: (x: T) => boolean): number {
  let n = 0
  while (n < list.length && pred(list[n])) n++
  return n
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
  hold: 'Consolidar',
  deload: 'Bajar peso',
  new: 'Nuevo',
}
