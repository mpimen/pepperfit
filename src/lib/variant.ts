import type { Exercise, Grip } from '../db/types'
import { GRIPS } from '../db/types'

/** Un ejercicio con su agarre: historial, récords y progresión van por variante. */
export interface Variant {
  exerciseId: string
  grip?: Grip | null
}

export function sameVariant(a: Variant, b: Variant): boolean {
  return a.exerciseId === b.exerciseId && (a.grip ?? null) === (b.grip ?? null)
}

/** Cuántas veces aparece antes la misma variante en la lista (para el mismo ejercicio repetido en un entreno). */
export function occurrenceOf(list: Variant[], idx: number): number {
  return list.slice(0, idx).filter((v) => sameVariant(v, list[idx])).length
}

export const GRIP_LABEL: Record<Grip, string> = {
  abierto: 'Abierto',
  cerrado: 'Cerrado',
  neutro: 'Neutro',
  supino: 'Supino',
  prono: 'Prono',
  cuerda: 'Cuerda',
}

const PULL: Grip[] = ['abierto', 'cerrado', 'neutro', 'supino']
const ROW: Grip[] = ['abierto', 'cerrado', 'neutro', 'supino', 'prono']
const PRESS: Grip[] = ['abierto', 'cerrado', 'neutro']
const CURL: Grip[] = ['abierto', 'cerrado', 'supino', 'prono', 'neutro', 'cuerda']

/** Agarres que tienen sentido en cada ejercicio del catálogo; los que no aparecen no admiten agarre. */
export const GRIPS_BY_EXERCISE: Record<string, Grip[]> = {
  'lat-pulldown': PULL,
  'diverging-lat-pulldown': PULL,
  'pull-up': ['abierto', 'cerrado', 'neutro'],
  'assisted-pull-up': PULL,
  'barbell-row': ROW,
  'db-row': ['neutro', 'supino', 'prono'],
  'seated-cable-row': ROW,
  't-bar-row': ['abierto', 'cerrado', 'neutro'],
  't-bar-row-machine': ['abierto', 'cerrado', 'neutro'],
  'machine-row': ROW,
  'diverging-seated-row': ['neutro', 'prono'],
  'low-row-plate': ['neutro', 'prono'],
  'incline-lever-row': ['neutro', 'prono'],
  'high-row': ['neutro', 'prono'],
  'straight-arm-pulldown': ['prono', 'cuerda'],
  'face-pull': ['cuerda', 'prono'],
  'upright-row': ['abierto', 'cerrado', 'cuerda'],
  'bench-press': PRESS,
  'incline-bench-press': PRESS,
  'decline-bench-press': PRESS,
  'db-bench-press': ['neutro', 'prono'],
  'db-incline-press': ['neutro', 'prono'],
  'chest-press-machine': ['neutro', 'prono'],
  'converging-chest-press': ['neutro', 'prono'],
  'multi-press': PRESS,
  'overhead-press': PRESS,
  'db-shoulder-press': ['neutro', 'prono'],
  'machine-shoulder-press': ['neutro', 'prono'],
  'converging-shoulder-press': ['neutro', 'prono'],
  'barbell-curl': ['abierto', 'cerrado', 'prono'],
  'ez-curl': ['abierto', 'cerrado', 'prono'],
  'cable-curl': CURL,
  'preacher-curl': ['abierto', 'cerrado', 'supino', 'neutro'],
  'triceps-pushdown': ['prono', 'supino', 'cuerda'],
  'overhead-triceps-ext': ['cuerda', 'prono'],
  'skull-crusher': ['abierto', 'cerrado'],
  'push-up': PRESS,
}

export function gripsFor(ex: Pick<Exercise, 'id' | 'isCustom'> | undefined): readonly Grip[] {
  if (!ex) return []
  return GRIPS_BY_EXERCISE[ex.id] ?? (ex.isCustom ? GRIPS : [])
}

/** "Jalón al pecho · cerrado" */
export function variantName(name: string, grip: Grip | null | undefined): string {
  return grip ? `${name} · ${GRIP_LABEL[grip].toLowerCase()}` : name
}
