import type { Equipment, SetSuggestion } from '../db/types'

/** Barra olímpica: no se calienta por debajo. */
const BAR_KG = 20

/**
 * Series de calentamiento antes de un peso de trabajo: rampa típica 50 % × 8, 70 % × 5, 85 % × 3, redondeada al
 * salto de peso del material. Se omiten los pasos que quedarían repetidos o en 0. Con poco peso hacen falta menos.
 */
export function warmupSets(workKg: number, equipment: Equipment | undefined, stepKg: number | null): SetSuggestion[] {
  if (!(workKg > 0)) return []
  const step = stepKg && stepKg > 0 ? stepKg : 2.5
  const min = equipment === 'Barra' ? BAR_KG : 0
  const ramp: [number, number][] =
    workKg >= 60 ? [[0.5, 8], [0.7, 5], [0.85, 3]] : workKg >= 25 ? [[0.5, 8], [0.75, 4]] : [[0.5, 8]]
  const out: SetSuggestion[] = []
  for (const [pct, reps] of ramp) {
    const kg = Math.max(min, Math.round((workKg * pct) / step) * step)
    if (kg <= 0 || kg >= workKg || out.some((s) => s.weightKg === kg)) continue
    out.push({ weightKg: kg, reps })
  }
  return out
}
