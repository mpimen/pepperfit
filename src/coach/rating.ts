import type { Exercise, Goal, Routine, WeekPlanItem } from '../db/types'
import { GOALS } from './goals'
import { MAJOR_MUSCLES, TRACKED_MUSCLES, exerciseProfile, type TrackedMuscle } from './muscles'

export type FindingLevel = 'good' | 'warn' | 'bad'

export interface Finding {
  level: FindingLevel
  title: string
  detail?: string
}

export type MuscleSets = Record<TrackedMuscle, number>

const PENALTY: Record<FindingLevel, number> = { good: 0, warn: 7, bad: 15 }
/** segundos que dura una serie, aparte del descanso */
const SET_SECONDS = 40

function emptyMuscles(): MuscleSets {
  return Object.fromEntries(TRACKED_MUSCLES.map((m) => [m, 0])) as MuscleSets
}

function score(findings: Finding[]) {
  const s = findings.reduce((acc, f) => acc - PENALTY[f.level], 100)
  return Math.max(0, Math.min(100, Math.round(s)))
}

const round1 = (n: number) => Math.round(n * 10) / 10
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`)

/** Series ponderadas por músculo (principal = 1, secundario = 0,5). */
export function routineMuscleSets(routine: Routine, exMap: Map<string, Exercise>): MuscleSets {
  const m = emptyMuscles()
  for (const re of routine.exercises) {
    const prof = exerciseProfile(exMap.get(re.exerciseId), re.exerciseId)
    for (const [muscle, w] of Object.entries(prof.muscles)) m[muscle as TrackedMuscle] += w * re.sets
  }
  return m
}

export function routineMinutes(routine: Routine): number {
  return Math.round(routine.exercises.reduce((t, re) => t + re.sets * (re.restSeconds + SET_SECONDS), 0) / 60)
}

export interface RoutineRating {
  score: number
  findings: Finding[]
  muscles: MuscleSets
  minutes: number
  totalSets: number
}

export function rateRoutine(routine: Routine, exMap: Map<string, Exercise>, goal: Goal): RoutineRating {
  const cfg = GOALS[goal]
  const muscles = routineMuscleSets(routine, exMap)
  const minutes = routineMinutes(routine)
  const totalSets = routine.exercises.reduce((n, e) => n + e.sets, 0)
  const f: Finding[] = []
  const name = (id: string) => exMap.get(id)?.name ?? 'Ejercicio'

  if (routine.exercises.length === 0) {
    return { score: 0, findings: [{ level: 'bad', title: 'La rutina está vacía', detail: 'Añade ejercicios para evaluarla.' }], muscles, minutes, totalSets }
  }

  // Duración
  if (minutes > 95) f.push({ level: 'bad', title: `Muy larga (~${minutes} min)`, detail: 'Más allá de 75–90 min la calidad de las series cae. Reparte ejercicios en otro día.' })
  else if (minutes > 80) f.push({ level: 'warn', title: `Algo larga (~${minutes} min)`, detail: 'Quita alguna serie de aislamiento o acorta descansos en accesorios.' })
  else if (minutes < 25) f.push({ level: 'warn', title: `Muy corta (~${minutes} min)`, detail: 'Hay margen para añadir trabajo si quieres progresar más rápido.' })
  else f.push({ level: 'good', title: `Duración razonable (~${minutes} min)` })

  // Volumen por músculo en la sesión
  const junk = TRACKED_MUSCLES.filter((m) => muscles[m] > 10)
  if (junk.length)
    f.push({
      level: 'warn',
      title: `Demasiadas series en una sesión: ${list(junk)}`,
      detail: 'Más de ~10 series de un músculo en un día aportan poco ("volumen basura"). Pasa parte a otro día.',
    })

  // Series por ejercicio
  const tooMany = routine.exercises.filter((e) => e.sets > 6)
  if (tooMany.length) f.push({ level: 'warn', title: `Demasiadas series en ${list(tooMany.map((e) => name(e.exerciseId)))}`, detail: 'Con 3–5 series de trabajo por ejercicio suele bastar.' })

  // Rangos de reps
  const noRange = routine.exercises.filter((e) => e.repsMin == null && e.repsMax == null)
  if (noRange.length)
    f.push({
      level: 'warn',
      title: `${noRange.length} ${noRange.length === 1 ? 'ejercicio' : 'ejercicios'} sin rango de reps`,
      detail: `Sin rango, el entrenador usa ${cfg.reps[0]}–${cfg.reps[1]} (${cfg.label}). Defínelo en la rutina para que las sugerencias de peso sean más precisas.`,
    })
  const [okMin, okMax] = cfg.repsOk
  const offRange = routine.exercises.filter((e) => (e.repsMax != null && e.repsMax > okMax) || (e.repsMin != null && e.repsMin < okMin))
  if (offRange.length)
    f.push({
      level: 'warn',
      title: `Rangos poco acordes a ${cfg.label.toLowerCase()}`,
      detail: `${list(offRange.map((e) => name(e.exerciseId)))}: para tu objetivo, mejor entre ${okMin} y ${okMax} reps.`,
    })
  if (!noRange.length && !offRange.length) f.push({ level: 'good', title: 'Rangos de reps definidos y acordes al objetivo' })

  // Descansos
  const shortCompound = routine.exercises.filter((e) => exerciseProfile(exMap.get(e.exerciseId), e.exerciseId).compound && e.restSeconds > 0 && e.restSeconds < cfg.restCompound * 0.66)
  if (shortCompound.length)
    f.push({
      level: 'warn',
      title: 'Descanso corto en compuestos',
      detail: `${list(shortCompound.map((e) => name(e.exerciseId)))}: descansa al menos ${Math.round((cfg.restCompound * 0.66) / 15) * 15} s para rendir en cada serie.`,
    })
  else f.push({ level: 'good', title: 'Descansos adecuados' })

  // Orden: compuestos antes que aislamientos del mismo músculo
  const badOrder: string[] = []
  routine.exercises.forEach((e, i) => {
    const p = exerciseProfile(exMap.get(e.exerciseId), e.exerciseId)
    if (p.compound) return
    const main = Object.entries(p.muscles).find(([, w]) => w === 1)?.[0]
    if (!main) return
    const laterCompound = routine.exercises.slice(i + 1).find((o) => {
      const op = exerciseProfile(exMap.get(o.exerciseId), o.exerciseId)
      return op.compound && op.muscles[main as TrackedMuscle] === 1
    })
    if (laterCompound) badOrder.push(`${name(e.exerciseId)} antes de ${name(laterCompound.exerciseId)}`)
  })
  if (badOrder.length) f.push({ level: 'warn', title: 'Orden mejorable', detail: `${badOrder.join('; ')}. Haz primero los compuestos, cuando estás más fresco.` })
  else f.push({ level: 'good', title: 'Buen orden: compuestos primero' })

  return { score: score(f), findings: f, muscles, minutes, totalSets }
}

export interface WeekMuscle {
  muscle: TrackedMuscle
  sets: number
  /** sesiones por semana con ≥ 2 series ponderadas de ese músculo */
  frequency: number
  status: 'low' | 'ok' | 'high' | 'none'
}

export interface WeekRating {
  score: number
  findings: Finding[]
  muscles: WeekMuscle[]
  range: [number, number]
  sessions: number
}

/** Plan efectivo: el guardado (sin rutinas borradas) o, si está vacío, todas las rutinas × 1. */
export function effectivePlan(plan: WeekPlanItem[], routines: Routine[]): WeekPlanItem[] {
  const ids = new Set(routines.map((r) => r.id))
  const valid = plan.filter((p) => ids.has(p.routineId) && p.timesPerWeek > 0)
  return valid.length ? valid : routines.map((r) => ({ routineId: r.id, timesPerWeek: 1 }))
}

export function rateWeek(plan: WeekPlanItem[], routines: Routine[], exMap: Map<string, Exercise>, goal: Goal): WeekRating {
  const cfg = GOALS[goal]
  const [lo, hi] = cfg.weeklySets
  const items = effectivePlan(plan, routines)
  const byId = new Map(routines.map((r) => [r.id, r]))
  const total = emptyMuscles()
  const freq = emptyMuscles()
  let sessions = 0
  for (const it of items) {
    const r = byId.get(it.routineId)
    if (!r) continue
    sessions += it.timesPerWeek
    const m = routineMuscleSets(r, exMap)
    for (const k of TRACKED_MUSCLES) {
      total[k] += m[k] * it.timesPerWeek
      if (m[k] >= 2) freq[k] += it.timesPerWeek
    }
  }

  const muscles: WeekMuscle[] = TRACKED_MUSCLES.map((muscle) => {
    const sets = round1(total[muscle])
    const status = sets === 0 ? 'none' : sets < lo ? 'low' : sets > hi * 1.25 ? 'high' : 'ok'
    return { muscle, sets, frequency: freq[muscle], status }
  })

  const f: Finding[] = []
  if (sessions === 0) {
    return { score: 0, findings: [{ level: 'bad', title: 'No hay rutinas en tu semana', detail: 'Crea rutinas y añádelas al plan semanal.' }], muscles, range: [lo, hi], sessions }
  }

  const major = muscles.filter((m) => MAJOR_MUSCLES.includes(m.muscle))
  const missing = major.filter((m) => m.sets < lo / 2)
  const low = major.filter((m) => m.sets >= lo / 2 && m.sets < lo)
  const high = major.filter((m) => m.status === 'high')
  for (const m of missing)
    f.push({ level: 'bad', title: `${m.muscle}: ${m.sets === 0 ? 'sin trabajo' : `solo ${formatSets(m.sets)} series`}`, detail: `Apunta a ${lo}–${hi} series semanales. ${ADVICE[m.muscle] ?? ''}`.trim() })
  if (low.length)
    f.push({
      level: 'warn',
      title: `Poco volumen: ${list(low.map((m) => m.muscle))}`,
      detail: `Están por debajo de ${lo} series/semana. Añade 2–4 series a la semana a cada uno.`,
    })
  if (high.length) f.push({ level: 'warn', title: `Mucho volumen: ${list(high.map((m) => m.muscle))}`, detail: `Por encima de ~${Math.round(hi * 1.25)} series/semana cuesta recuperarse. Puedes recortar sin perder progreso.` })
  if (!missing.length && !low.length && !high.length) f.push({ level: 'good', title: `Volumen semanal en rango (${lo}–${hi} series por músculo)` })

  const once = major.filter((m) => m.sets >= lo / 2 && m.frequency === 1)
  if (once.length)
    f.push({
      level: 'warn',
      title: `Solo 1 vez por semana: ${list(once.map((m) => m.muscle))}`,
      detail: 'Repartir el mismo volumen en 2 sesiones suele dar mejores resultados.',
    })
  else if (sessions >= 2) f.push({ level: 'good', title: 'Buena frecuencia (cada músculo 2+ veces)' })

  const push = total.Pecho
  const pull = total.Espalda
  if (push > 0 && pull < push * 0.7) f.push({ level: 'warn', title: 'Más empuje que tirón', detail: `Pecho ${formatSets(push)} vs espalda ${formatSets(pull)} series. Equilíbralo con remos o jalones; protege los hombros.` })
  const quads = total.Cuádriceps
  const hams = total.Isquiotibiales
  if (quads > 0 && hams < quads * 0.5) f.push({ level: 'warn', title: 'Isquios descompensados', detail: `Cuádriceps ${formatSets(quads)} vs isquios ${formatSets(hams)} series. Añade peso muerto rumano o curl femoral.` })

  return { score: score(f), findings: f, muscles, range: [lo, hi], sessions }
}

export function formatSets(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')
}

const ADVICE: Partial<Record<TrackedMuscle, string>> = {
  Pecho: 'Prueba press banca o press inclinado con mancuernas.',
  Espalda: 'Prueba dominadas, jalón o remo.',
  Hombros: 'Añade press militar o elevaciones laterales.',
  Bíceps: 'Añade curl con barra o martillo.',
  Tríceps: 'Añade extensiones en polea o fondos.',
  Cuádriceps: 'Añade sentadilla, prensa o extensiones.',
  Isquiotibiales: 'Añade peso muerto rumano o curl femoral.',
  Glúteos: 'Añade hip thrust o sentadilla búlgara.',
}

export function scoreLabel(score: number): { label: string; tone: 'good' | 'warn' | 'bad' } {
  if (score >= 85) return { label: 'Excelente', tone: 'good' }
  if (score >= 70) return { label: 'Buena', tone: 'good' }
  if (score >= 50) return { label: 'Mejorable', tone: 'warn' }
  return { label: 'Floja', tone: 'bad' }
}
