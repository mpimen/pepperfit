import type { ProgressionKind } from '../db/types'
import { MAJOR_MUSCLES } from './muscles'
import type { MuscleSets, WeekRating } from './rating'

export interface ProgressEntry {
  /** nombre con agarre, p. ej. "Jalón al pecho · cerrado" */
  name: string
  routine: string
  kind: ProgressionKind
  message: string
}

export interface NextStep {
  tone: 'good' | 'warn' | 'bad'
  title: string
  detail: string
  /** pestaña del Entrenador donde ampliar */
  tab: 'ejercicios' | 'plan'
}

const names = (xs: string[]) => {
  const u = [...new Set(xs)]
  return u.length <= 2 ? u.join(' y ') : `${u.slice(0, 2).join(', ')} y ${u.length - 2} más`
}

/** Hasta `max` acciones, de la más importante a la menos: primero lo que frena el progreso, luego lo que toca subir. */
/**
 * @param lastWeek series hechas la semana pasada (para avisar si te quedaste muy por debajo de lo planificado)
 */
export function nextSteps(entries: ProgressEntry[], week: WeekRating | null, max = 3, lastWeek?: MuscleSets): NextStep[] {
  const of = (k: ProgressionKind) => entries.filter((e) => e.kind === k)
  const out: NextStep[] = []
  const bad = week?.muscles.filter((m) => m.level === 'bad') ?? []
  const warn = week?.muscles.filter((m) => m.level === 'warn') ?? []
  const range = week ? `${week.range[0]}–${week.range[1]}` : ''

  if (bad.length)
    out.push({ tone: 'bad', title: `Faltan series de ${names(bad.map((m) => m.muscle.toLowerCase()))}`, detail: `Apunta a ${range} series semanales por músculo.`, tab: 'plan' })
  // solo músculos con un plan razonable (≥ 4 series) y que se quedaron en menos de la mitad
  const missed = lastWeek && week ? week.muscles.filter((m) => MAJOR_MUSCLES.includes(m.muscle) && m.sets >= 4 && lastWeek[m.muscle] < m.sets / 2) : []
  if (missed.length)
    out.push({
      tone: 'warn',
      title: `La semana pasada hiciste pocas series de ${names(missed.map((m) => m.muscle.toLowerCase()))}`,
      detail: missed.map((m) => `${m.muscle}: ${lastWeek![m.muscle]} de ${m.sets}`).join(' · ') + '. Si faltaste a algún entreno, recupéralo o reparte esas series.',
      tab: 'plan',
    })
  const deload = of('deload')
  if (deload.length)
    out.push({ tone: 'warn', title: `Baja el peso en ${names(deload.map((e) => e.name))}`, detail: deload[0].message, tab: 'ejercicios' })
  const up = [...of('increase'), ...of('bodyweight')]
  if (up.length) out.push({ tone: 'good', title: `Sube en ${names(up.map((e) => e.name))}`, detail: up[0].message, tab: 'ejercicios' })
  const stalled = of('stalled')
  if (stalled.length)
    out.push({ tone: 'warn', title: `${names(stalled.map((e) => e.name))}: ${stalled.length === 1 ? 'estancado' : 'estancados'}`, detail: stalled[0].message, tab: 'ejercicios' })
  if (warn.length)
    out.push({ tone: 'warn', title: `Pocas series de ${names(warn.map((m) => m.muscle.toLowerCase()))}`, detail: `Por debajo de ${week!.range[0]} series semanales.`, tab: 'plan' })
  const hold = of('hold')
  if (hold.length) out.push({ tone: 'warn', title: `Consolida ${names(hold.map((e) => e.name))}`, detail: hold[0].message, tab: 'ejercicios' })
  return out.slice(0, max)
}
