/** Discos habituales de gimnasio (kg), de mayor a menor. */
export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const

export interface PlateLoad {
  /** discos a cada lado de la barra, de dentro hacia fuera */
  perSide: number[]
  /** kg que no se pueden montar con los discos disponibles (0 si el peso es exacto) */
  missingKg: number
}

/** Discos por lado para llegar a `totalKg` con una barra de `barKg`. Reparte de mayor a menor disco. */
export function platesPerSide(totalKg: number, barKg = 20, plates: readonly number[] = PLATES_KG): PlateLoad {
  let rest = Math.round(((totalKg - barKg) / 2) * 1000) / 1000
  if (!(rest > 0)) return { perSide: [], missingKg: 0 }
  const perSide: number[] = []
  for (const p of plates) {
    while (rest + 1e-9 >= p) {
      perSide.push(p)
      rest = Math.round((rest - p) * 1000) / 1000
    }
  }
  return { perSide, missingKg: Math.round(rest * 2 * 1000) / 1000 }
}
