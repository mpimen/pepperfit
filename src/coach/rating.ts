import { weekStart } from '../lib/calendar'
import type { Exercise, Goal, Routine, WeekPlanItem, Workout, WorkoutExercise } from '../db/types'
import { GOALS } from './goals'
import { MAJOR_MUSCLES, REGIONS, TRACKED_MUSCLES, exerciseProfile, exerciseRegions, type Region, type TrackedMuscle } from './muscles'

/** good = criterio cumplido, warn/bad = mejorable (bad = falta algo importante), info = orientativo, no cuenta. */
export type FindingLevel = 'good' | 'warn' | 'bad' | 'info'

export interface Finding {
  level: FindingLevel
  title: string
  detail?: string
  /** en qué se basa la regla (fuente o "criterio habitual"); se muestra al expandir */
  why?: string
}

/** Resultado de evaluar una rutina o la semana: criterios cumplidos sobre los que cuentan. */
export interface Verdict {
  met: number
  total: number
}

export function verdict(findings: Finding[]): Verdict {
  const counted = findings.filter((f) => f.level !== 'info')
  return { met: counted.filter((f) => f.level === 'good').length, total: counted.length }
}

export function verdictTone({ met, total }: Verdict): 'good' | 'warn' | 'bad' {
  if (total === 0) return 'warn'
  const r = met / total
  return r >= 0.85 ? 'good' : r >= 0.6 ? 'warn' : 'bad'
}

export type MuscleSets = Record<TrackedMuscle, number>

/** segundos que dura una serie, aparte del descanso */
const SET_SECONDS = 40
/** Descanso mínimo recomendado entre series (s). */
export const MIN_REST_SECONDS = 60

function emptyMuscles(): MuscleSets {
  return Object.fromEntries(TRACKED_MUSCLES.map((m) => [m, 0])) as MuscleSets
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

/**
 * Series de trabajo hechas por músculo en los entrenos con inicio en [from, to): completadas, sin calentamiento y con reps.
 * Mismo reparto que el plan (secundarios 0,5) para poder compararlas.
 */
export function loggedMuscleSets(finished: Workout[], exMap: Map<string, Exercise>, from: number, to: number): MuscleSets {
  const m = emptyMuscles()
  for (const w of finished) {
    if (w.startedAt < from || w.startedAt >= to) continue
    for (const e of w.exercises) {
      const n = workingSets(e)
      if (!n) continue
      for (const [k, weight] of Object.entries(exerciseProfile(exMap.get(e.exerciseId), e.exerciseId).muscles) as [TrackedMuscle, number][]) m[k] += weight * n
    }
  }
  for (const k of TRACKED_MUSCLES) m[k] = round1(m[k])
  return m
}

export type RegionSets = Partial<Record<Region, number>>

/** Como `loggedMuscleSets`, por parte del músculo y teniendo en cuenta el agarre de cada ejercicio. */
export function loggedRegionSets(finished: Workout[], exMap: Map<string, Exercise>, from: number, to: number): RegionSets {
  const out: RegionSets = {}
  for (const w of finished) {
    if (w.startedAt < from || w.startedAt >= to) continue
    for (const e of w.exercises) {
      const n = workingSets(e)
      if (!n) continue
      for (const [r, weight] of Object.entries(exerciseRegions(exMap.get(e.exerciseId), e.exerciseId, e.grip)) as [Region, number][]) out[r] = (out[r] ?? 0) + weight * n
    }
  }
  for (const r of Object.keys(out) as Region[]) out[r] = round1(out[r]!)
  return out
}

export interface MuscleWeek {
  /** lunes de la semana */
  from: number
  sets: number
  regions: RegionSets
}

/** Series hechas de un músculo en las últimas `weeks` semanas (la actual incluida, la última), con su reparto por partes. */
export function weeklyMuscleHistory(finished: Workout[], exMap: Map<string, Exercise>, muscle: TrackedMuscle, weeks: number, now: number): MuscleWeek[] {
  const parts: readonly Region[] = (REGIONS as Partial<Record<TrackedMuscle, readonly Region[]>>)[muscle] ?? []
  const out: MuscleWeek[] = []
  let from = weekStart(now)
  let to = Infinity
  for (let i = 0; i < weeks; i++) {
    const regions = loggedRegionSets(finished, exMap, from, to)
    out.unshift({
      from,
      sets: loggedMuscleSets(finished, exMap, from, to)[muscle],
      regions: Object.fromEntries(parts.filter((r) => regions[r]).map((r) => [r, regions[r]])),
    })
    to = from
    from = weekStart(from - 1)
  }
  return out
}

export interface RoutineRating {
  verdict: Verdict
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
    const findings: Finding[] = [{ level: 'bad', title: 'La rutina está vacía', detail: 'Añade ejercicios para evaluarla.' }]
    return { verdict: verdict(findings), findings, muscles, minutes, totalSets }
  }

  // Duración (criterio habitual, sin estudio detrás)
  if (minutes > 95) f.push({ level: 'warn', title: `Muy larga (~${minutes} min)`, detail: 'Más de 90 min suele ser difícil de sostener. Si te cuesta terminarla, reparte ejercicios en otro día.', why: 'Criterio habitual de programación; sin evidencia directa.' })
  else if (minutes < 20) f.push({ level: 'warn', title: `Muy corta (~${minutes} min)`, detail: 'Hay margen para añadir trabajo si quieres progresar más rápido.', why: 'Criterio habitual de programación; sin evidencia directa.' })
  else f.push({ level: 'good', title: `Duración razonable (~${minutes} min)` })

  // Rangos de reps: sin rango las sugerencias usan el del objetivo
  const noRange = routine.exercises.filter((e) => e.repsMin == null && e.repsMax == null)
  if (noRange.length)
    f.push({
      level: 'warn',
      title: `${noRange.length} ${noRange.length === 1 ? 'ejercicio' : 'ejercicios'} sin rango de reps`,
      detail: `Sin rango, el entrenador usa ${cfg.reps[0]}–${cfg.reps[1]} (${cfg.label}). Defínelo en la rutina para que las sugerencias de peso sean más precisas.`,
      why: 'La doble progresión necesita un rango objetivo para decidir cuándo subir peso.',
    })
  const [okMin, okMax] = cfg.repsOk
  const offRange = routine.exercises.filter((e) => (e.repsMax != null && e.repsMax > okMax) || (e.repsMin != null && e.repsMin < okMin))
  if (offRange.length)
    f.push({
      level: 'warn',
      title: `Rangos poco acordes a ${cfg.label.toLowerCase()}`,
      detail: `${list(offRange.map((e) => name(e.exerciseId)))}: para tu objetivo, mejor entre ${okMin} y ${okMax} reps.`,
      why: 'Revisión de Schoenfeld 2021: ≈6–20 reps sirven para hipertrofia si las series acaban cerca del fallo.',
    })
  if (!noRange.length && !offRange.length) f.push({ level: 'good', title: 'Rangos de reps definidos y acordes al objetivo' })

  // Descansos: lo que respalda la literatura es no descansar menos de ~1 min
  const veryShort = routine.exercises.filter((e) => e.restSeconds > 0 && e.restSeconds < MIN_REST_SECONDS)
  if (veryShort.length)
    f.push({
      level: 'warn',
      title: 'Descansos muy cortos',
      detail: `${list(veryShort.map((e) => name(e.exerciseId)))}: descansa al menos ${MIN_REST_SECONDS} s entre series.`,
      why: 'Schoenfeld 2016 y Singer 2024: descansar menos de ~60 s probablemente rinde peor; más de 60 s da un beneficio pequeño.',
    })
  else f.push({ level: 'good', title: `Descansos de al menos ${MIN_REST_SECONDS} s` })

  // Orientativos (sin evidencia clara): no cuentan en el resultado
  const junk = TRACKED_MUSCLES.filter((m) => muscles[m] > 10)
  if (junk.length)
    f.push({
      level: 'info',
      title: `Muchas series en una sesión: ${list(junk)}`,
      detail: 'Más de ~10 series de un músculo en un día puede aportar menos por serie. Si te cuesta recuperarte, reparte parte en otro día.',
      why: 'No he encontrado un tope de series por sesión demostrado.',
    })
  const tooMany = routine.exercises.filter((e) => e.sets > 6)
  if (tooMany.length) f.push({ level: 'info', title: `Muchas series en ${list(tooMany.map((e) => name(e.exerciseId)))}`, detail: 'Con 3–5 series de trabajo por ejercicio suele bastar.', why: 'Criterio habitual; sin evidencia directa.' })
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
  if (badOrder.length) f.push({ level: 'info', title: 'Orden: aislamiento antes que compuesto', detail: `${badOrder.join('; ')}. Lo habitual es empezar por lo que más carga.`, why: 'Criterio habitual; sin evidencia directa.' })

  return { verdict: verdict(f), findings: f, muscles, minutes, totalSets }
}

export interface WeekMuscle {
  muscle: TrackedMuscle
  sets: number
  /** sesiones por semana con ≥ 2 series ponderadas de ese músculo */
  frequency: number
  status: 'low' | 'ok' | 'high' | 'none'
  /** valoración: good/warn/bad en músculos principales (cuenta como criterio); info en los opcionales */
  level: Finding['level']
  /** reparto orientativo entre las partes del músculo (vacío si no tiene partes) */
  regions: { region: Region; sets: number }[]
}

export interface WeekRating {
  verdict: Verdict
  findings: Finding[]
  muscles: WeekMuscle[]
  range: [number, number]
  sessions: number
  /** 'logged': series apuntadas en la semana `from`; 'planned': rutinas × plan (aún no hay semanas con entrenos) */
  basis: 'logged' | 'planned'
  /** lunes de la semana valorada (solo con basis 'logged') */
  from: number | null
}

/** Plan efectivo: el guardado (sin rutinas borradas) o, si está vacío, todas las rutinas × 1. */
export function effectivePlan(plan: WeekPlanItem[], routines: Routine[]): WeekPlanItem[] {
  const ids = new Set(routines.map((r) => r.id))
  const known = plan.filter((p) => ids.has(p.routineId))
  // sin plan guardado (o solo con rutinas borradas): todas una vez. Un plan guardado se respeta, aunque tenga 0.
  if (known.length === 0) return routines.map((r) => ({ routineId: r.id, timesPerWeek: 1 }))
  return known.filter((p) => p.timesPerWeek > 0)
}

/** Series que cuentan en un entreno: completadas, sin calentamiento y con reps. */
export function workingSets(e: WorkoutExercise): number {
  return e.sets.filter((s) => s.completed && s.type !== 'warmup' && (s.reps ?? 0) > 0).length
}

/** Último entreno terminado de cada rutina: lo que de verdad haces en ella (series y ejercicios añadidos incluidos). */
export function lastSessions(finished: Workout[]): Map<string, Workout> {
  const out = new Map<string, Workout>()
  for (const w of finished) if (w.routineId && (out.get(w.routineId)?.startedAt ?? -Infinity) < w.startedAt) out.set(w.routineId, w)
  return out
}

/** Volumen de una sesión de la rutina: el de su último entreno si existe; si nunca la hiciste, el de la plantilla. */
export function sessionVolume(routine: Routine, last: Workout | undefined, exMap: Map<string, Exercise>): { muscles: MuscleSets; regions: RegionSets; sets: number } {
  if (last && last.exercises.some((e) => workingSets(e) > 0))
    return {
      muscles: loggedMuscleSets([last], exMap, -Infinity, Infinity),
      regions: loggedRegionSets([last], exMap, -Infinity, Infinity),
      sets: last.exercises.reduce((n, e) => n + workingSets(e), 0),
    }
  return { muscles: routineMuscleSets(routine, exMap), regions: routineRegionSets(routine, exMap), sets: routine.exercises.reduce((n, e) => n + e.sets, 0) }
}

/**
 * Valora la semana. Con `logged` (la semana de referencia: lunes y sus entrenos) cuenta **las series apuntadas** de esa
 * semana, las mismas que enseña la gráfica de semanas de cada músculo. Sin semanas con entrenos, valora el plan
 * (plantillas de las rutinas × veces por semana).
 */
export function rateWeek(
  plan: WeekPlanItem[],
  routines: Routine[],
  exMap: Map<string, Exercise>,
  goal: Goal,
  logged?: { from: number; workouts: Workout[] } | null,
): WeekRating {
  const cfg = GOALS[goal]
  const [lo, hi] = cfg.weeklySets
  const total = emptyMuscles()
  const freq = emptyMuscles()
  let regionTotal: Partial<Record<Region, number>> = {}
  let sessions = 0
  const basis: WeekRating['basis'] = logged && logged.workouts.length ? 'logged' : 'planned'
  const basisFrom = basis === 'logged' ? logged!.from : null
  if (logged && logged.workouts.length) {
    sessions = logged.workouts.length
    const m = loggedMuscleSets(logged.workouts, exMap, -Infinity, Infinity)
    regionTotal = loggedRegionSets(logged.workouts, exMap, -Infinity, Infinity)
    for (const k of TRACKED_MUSCLES) total[k] = m[k]
    for (const w of logged.workouts) {
      const one = loggedMuscleSets([w], exMap, -Infinity, Infinity)
      for (const k of TRACKED_MUSCLES) if (one[k] >= 2) freq[k]++
    }
  } else {
    const byId = new Map(routines.map((r) => [r.id, r]))
    for (const it of effectivePlan(plan, routines)) {
      const r = byId.get(it.routineId)
      if (!r) continue
      sessions += it.timesPerWeek
      const m = routineMuscleSets(r, exMap)
      for (const [region, n] of Object.entries(routineRegionSets(r, exMap)) as [Region, number][])
        regionTotal[region] = (regionTotal[region] ?? 0) + n * it.timesPerWeek
      for (const k of TRACKED_MUSCLES) {
        total[k] += m[k] * it.timesPerWeek
        if (m[k] >= 2) freq[k] += it.timesPerWeek
      }
    }
  }

  const muscles: WeekMuscle[] = TRACKED_MUSCLES.map((muscle) => {
    const sets = round1(total[muscle])
    const status = sets === 0 ? 'none' : sets < lo ? 'low' : sets > hi * 1.25 ? 'high' : 'ok'
    const parts: readonly Region[] = (REGIONS as Partial<Record<TrackedMuscle, readonly Region[]>>)[muscle] ?? []
    const level: Finding['level'] = !MAJOR_MUSCLES.includes(muscle) ? 'info' : sets >= lo ? 'good' : sets < lo / 2 ? 'bad' : 'warn'
    return { muscle, sets, frequency: freq[muscle], status, level, regions: parts.map((region) => ({ region, sets: round1(regionTotal[region] ?? 0) })) }
  })

  const f: Finding[] = []
  if (sessions === 0) {
    // sin plan no hay nada que juzgar: no se inventa una nota
    return { verdict: { met: 0, total: 0 }, findings: [{ level: 'info', title: 'Aún no hay rutinas en tu semana', detail: 'Crea rutinas y marca cuántas veces haces cada una para ver el reparto por músculo.' }], muscles, range: [lo, hi], sessions, basis, from: basisFrom }
  }

  // Un criterio por músculo principal: series semanales dentro del rango del objetivo
  const major = muscles.filter((m) => MAJOR_MUSCLES.includes(m.muscle))
  for (const m of major) {
    if (m.level === 'good') {
      f.push({ level: 'good', title: `${m.muscle}: ${formatSets(m.sets)} series/sem (en rango)` })
    } else if (m.level === 'bad') {
      f.push({ level: 'bad', title: `${m.muscle}: ${m.sets === 0 ? 'sin trabajo' : `solo ${formatSets(m.sets)} series`}`, detail: `Apunta a ${lo}–${hi} series semanales. ${ADVICE[m.muscle] ?? ''}`.trim(), why: volumeWhy })
    } else {
      f.push({ level: 'warn', title: `${m.muscle}: ${formatSets(m.sets)} series/sem (bajo)`, detail: `Por debajo de ${lo}. Añade ${Math.ceil(lo - m.sets)}–${Math.ceil(lo - m.sets) + 2} series a la semana.`, why: volumeWhy })
    }
  }

  // Orientativos (sin evidencia clara de un valor concreto): no cuentan en el resultado
  const high = major.filter((m) => m.status === 'high')
  if (high.length)
    f.push({
      level: 'info',
      title: `Volumen alto: ${list(high.map((m) => m.muscle))}`,
      detail: `Más de ~${Math.round(hi * 1.25)} series/semana. Si te recuperas y progresas, no hay que recortar; si te estancas, es el primer sitio donde mirar.`,
      why: 'Los estudios no han encontrado un tope claro; el beneficio por serie baja.',
    })
  const once = major.filter((m) => m.sets >= lo / 2 && m.frequency === 1)
  if (once.length)
    f.push({
      level: 'info',
      title: `Solo 1 vez por semana: ${list(once.map((m) => m.muscle))}`,
      detail: 'Si el volumen semanal es el mismo, la frecuencia importa poco; repartirlo ayuda sobre todo a hacer cada sesión menos pesada.',
      why: 'Pelland 2024 estudia la frecuencia, pero con el volumen igualado el efecto es pequeño; no lo cuento como criterio.',
    })
  const push = total.Pecho
  const pull = total.Espalda
  if (push > 0 && pull < push * 0.7) f.push({ level: 'info', title: 'Más empuje que tirón', detail: `Pecho ${formatSets(push)} vs espalda ${formatSets(pull)} series.`, why: 'Criterio habitual; sin evidencia directa.' })
  const quads = total.Cuádriceps
  const hams = total.Isquiotibiales
  if (quads > 0 && hams < quads * 0.5) f.push({ level: 'info', title: 'Isquios por debajo de cuádriceps', detail: `Cuádriceps ${formatSets(quads)} vs isquios ${formatSets(hams)} series.`, why: 'Criterio habitual; sin evidencia directa.' })

  // Partes que se suelen quedar cortas con solo ejercicios básicos (orientativo, no cuenta)
  const thin = muscles.flatMap((m) =>
    m.sets >= lo / 2 ? m.regions.filter((r) => WATCH_REGIONS.includes(r.region) && r.sets < MIN_REGION_SETS) : [],
  )
  if (thin.length)
    f.push({
      level: 'info',
      title: `Poco trabajo directo: ${list(thin.map((r) => r.region))}`,
      detail: `${thin.map((r) => `${r.region}: ${formatSets(r.sets)} series/sem`).join(' · ')}. ${thin.map((r) => REGION_ADVICE[r.region]).filter(Boolean).join(' ')}`,
      why: 'Reparto por partes según biomecánica y algunos estudios de hipertrofia regional; orientativo.',
    })

  return { verdict: verdict(f), findings: f, muscles, range: [lo, hi], sessions, basis, from: basisFrom }
}

/** Partes de músculo que conviene vigilar: las que los ejercicios básicos apenas trabajan. */
const WATCH_REGIONS: Region[] = ['Pecho superior', 'Deltoide lateral', 'Deltoide posterior']
const MIN_REGION_SETS = 2
const REGION_ADVICE: Partial<Record<Region, string>> = {
  'Pecho superior': 'Press inclinado.',
  'Deltoide lateral': 'Elevaciones laterales.',
  'Deltoide posterior': 'Pájaros o face pull.',
}

/** Series ponderadas por parte de músculo en una rutina. */
export function routineRegionSets(routine: Routine, exMap: Map<string, Exercise>): Partial<Record<Region, number>> {
  const out: Partial<Record<Region, number>> = {}
  for (const re of routine.exercises) {
    for (const [region, w] of Object.entries(exerciseRegions(exMap.get(re.exerciseId), re.exerciseId, re.grip)) as [Region, number][])
      out[region] = (out[region] ?? 0) + w * re.sets
  }
  return out
}

export const VOLUME_WHY = 'Schoenfeld 2017 y Pelland 2024: más series semanales por músculo → más hipertrofia, con rendimientos decrecientes.'
const volumeWhy = VOLUME_WHY

export function formatSets(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',')
}

export const ADVICE: Partial<Record<TrackedMuscle, string>> = {
  Pecho: 'Prueba press banca o press inclinado con mancuernas.',
  Espalda: 'Prueba dominadas, jalón o remo.',
  Hombros: 'Añade press militar o elevaciones laterales.',
  Bíceps: 'Añade curl con barra o martillo.',
  Tríceps: 'Añade extensiones en polea o fondos.',
  Cuádriceps: 'Añade sentadilla, prensa o extensiones.',
  Isquiotibiales: 'Añade peso muerto rumano o curl femoral.',
  Glúteos: 'Añade hip thrust o sentadilla búlgara.',
}
