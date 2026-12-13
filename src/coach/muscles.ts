import type { Equipment, Exercise, Grip, MuscleGroup } from '../db/types'

/** Músculos que se evalúan en el reparto (sin "Cuerpo completo" ni "Cardio"). */
export const TRACKED_MUSCLES = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Gemelos',
  'Abdominales',
  'Antebrazo',
  'Aductores',
  'Trapecio',
  'Lumbar',
] as const satisfies readonly MuscleGroup[]
export type TrackedMuscle = (typeof TRACKED_MUSCLES)[number]

/** Músculos "grandes" a los que se exige volumen semanal mínimo. Antebrazo, gemelos, abdominales, aductores, trapecio y lumbar son opcionales. */
export const MAJOR_MUSCLES: TrackedMuscle[] = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Cuádriceps', 'Isquiotibiales', 'Glúteos']

export type MuscleWeights = Partial<Record<TrackedMuscle, number>>

export interface ExerciseProfile {
  muscles: MuscleWeights
  compound: boolean
  lower: boolean
}

const P = (muscles: MuscleWeights, compound = false, lower = false): ExerciseProfile => ({ muscles, compound, lower })

/** Principal = 1, secundario = 0,5. */
const PROFILES: Record<string, ExerciseProfile> = {
  'bench-press': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  'incline-bench-press': P({ Pecho: 1, Hombros: 0.5, Tríceps: 0.5 }, true),
  'decline-bench-press': P({ Pecho: 1, Tríceps: 0.5 }, true),
  'db-bench-press': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  'db-incline-press': P({ Pecho: 1, Hombros: 0.5, Tríceps: 0.5 }, true),
  'db-fly': P({ Pecho: 1 }),
  'cable-crossover': P({ Pecho: 1 }),
  'pec-deck': P({ Pecho: 1 }),
  'chest-press-machine': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  'push-up': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  dips: P({ Pecho: 1, Tríceps: 1, Hombros: 0.5 }, true),

  deadlift: P({ Espalda: 1, Isquiotibiales: 1, Glúteos: 1, Lumbar: 1, Trapecio: 0.5, Antebrazo: 0.5 }, true, true),
  'pull-up': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'chin-up': P({ Espalda: 1, Bíceps: 1 }, true),
  'lat-pulldown': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'barbell-row': P({ Espalda: 1, Bíceps: 0.5, Hombros: 0.5, Lumbar: 0.5 }, true),
  'db-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'seated-cable-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  't-bar-row': P({ Espalda: 1, Bíceps: 0.5, Lumbar: 0.5 }, true),
  'machine-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'straight-arm-pulldown': P({ Espalda: 1 }),
  'back-extension': P({ Lumbar: 1, Glúteos: 0.5, Isquiotibiales: 0.5 }, false, true),
  'back-extension-machine': P({ Lumbar: 1, Glúteos: 0.5 }, false, true),
  shrug: P({ Trapecio: 1 }),

  'overhead-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'db-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'machine-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'lateral-raise': P({ Hombros: 1 }),
  'cable-lateral-raise': P({ Hombros: 1 }),
  'front-raise': P({ Hombros: 1 }),
  'rear-delt-fly': P({ Hombros: 1 }),
  'face-pull': P({ Hombros: 1, Espalda: 0.5, Trapecio: 0.5 }),
  'upright-row': P({ Hombros: 1, Trapecio: 1 }),

  'barbell-curl': P({ Bíceps: 1, Antebrazo: 0.5 }),
  'ez-curl': P({ Bíceps: 1, Antebrazo: 0.5 }),
  'db-curl': P({ Bíceps: 1 }),
  'hammer-curl': P({ Bíceps: 1, Antebrazo: 0.5 }),
  'preacher-curl': P({ Bíceps: 1 }),
  'cable-curl': P({ Bíceps: 1 }),
  'incline-db-curl': P({ Bíceps: 1 }),

  'triceps-pushdown': P({ Tríceps: 1 }),
  'overhead-triceps-ext': P({ Tríceps: 1 }),
  'skull-crusher': P({ Tríceps: 1 }),
  'close-grip-bench': P({ Tríceps: 1, Pecho: 0.5, Hombros: 0.5 }, true),
  'db-kickback': P({ Tríceps: 1 }),
  'wrist-curl': P({ Antebrazo: 1 }),

  squat: P({ Cuádriceps: 1, Glúteos: 1, Aductores: 0.5, Isquiotibiales: 0.5 }, true, true),
  'front-squat': P({ Cuádriceps: 1, Glúteos: 0.5, Aductores: 0.5 }, true, true),
  'hack-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'leg-press': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'leg-extension': P({ Cuádriceps: 1 }, false, true),
  'bulgarian-split-squat': P({ Cuádriceps: 1, Glúteos: 1, Aductores: 0.5 }, true, true),
  lunge: P({ Cuádriceps: 1, Glúteos: 0.5, Aductores: 0.5 }, true, true),
  'goblet-squat': P({ Cuádriceps: 1, Glúteos: 0.5, Aductores: 0.5 }, true, true),
  'romanian-deadlift': P({ Isquiotibiales: 1, Glúteos: 1, Lumbar: 0.5 }, true, true),
  'db-romanian-deadlift': P({ Isquiotibiales: 1, Glúteos: 1, Lumbar: 0.5 }, true, true),
  'lying-leg-curl': P({ Isquiotibiales: 1 }, false, true),
  'seated-leg-curl': P({ Isquiotibiales: 1 }, false, true),
  'hip-thrust': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'glute-kickback': P({ Glúteos: 1 }, false, true),
  'hip-abduction': P({ Glúteos: 1 }, false, true),
  'hip-adduction': P({ Aductores: 1 }, false, true),
  'standing-calf-raise': P({ Gemelos: 1 }, false, true),
  'seated-calf-raise': P({ Gemelos: 1 }, false, true),

  plank: P({ Abdominales: 1 }),
  crunch: P({ Abdominales: 1 }),
  'cable-crunch': P({ Abdominales: 1 }),
  'hanging-leg-raise': P({ Abdominales: 1 }),
  'ab-wheel': P({ Abdominales: 1 }),
  'russian-twist': P({ Abdominales: 1 }),

  // Máquinas (los aislados usan el perfil por grupo muscular)
  'converging-chest-press': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  'multi-press': P({ Pecho: 1, Tríceps: 0.5, Hombros: 0.5 }, true),
  'diverging-lat-pulldown': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'diverging-seated-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'assisted-pull-up': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'low-row-plate': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'incline-lever-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'high-row': P({ Espalda: 1, Bíceps: 0.5, Hombros: 0.5, Trapecio: 0.5 }, true),
  't-bar-row-machine': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'converging-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'assisted-dips': P({ Tríceps: 1, Pecho: 0.5, Hombros: 0.5 }, true),
  'pendulum-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'belt-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'machine-hip-thrust': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'standing-hip-thrust-machine': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),

  'kettlebell-swing': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'farmers-walk': P({ Antebrazo: 1, Trapecio: 1 }, true),
  'power-clean': P({ Glúteos: 0.5, Cuádriceps: 0.5, Isquiotibiales: 0.5, Trapecio: 1, Lumbar: 0.5 }, true, true),
}

/**
 * Partes de cada músculo (uso interno: reparto orientativo y mapa del cuerpo). Los músculos sin entrada se tratan
 * como una sola parte. Reparto por biomecánica y algunos estudios (ver docs/coach-evidence.md): no puntúa.
 */
export const REGIONS = {
  Pecho: ['Pecho superior', 'Pecho medio', 'Pecho inferior'],
  Espalda: ['Dorsal', 'Espalda media'],
  Hombros: ['Deltoide anterior', 'Deltoide lateral', 'Deltoide posterior'],
  Bíceps: ['Bíceps cabeza larga', 'Bíceps cabeza corta', 'Braquial'],
  Tríceps: ['Tríceps cabeza larga', 'Tríceps cabezas lateral y medial'],
  Cuádriceps: ['Recto femoral', 'Vastos'],
  Glúteos: ['Glúteo mayor', 'Glúteo medio'],
  Gemelos: ['Gastrocnemio', 'Sóleo'],
  Abdominales: ['Recto abdominal', 'Oblicuos'],
} as const satisfies Partial<Record<TrackedMuscle, readonly string[]>>
export type Region = (typeof REGIONS)[keyof typeof REGIONS][number]

/**
 * Partes que trabaja cada ejercicio. Por cada músculo del perfil, su peso se reparte a partes iguales entre las partes
 * indicadas de ese músculo; si no se indica ninguna, entre todas (trabajo general).
 */
export const REGION_FOCUS: Record<string, Region[]> = {
  'bench-press': ['Pecho medio', 'Pecho inferior', 'Deltoide anterior'],
  'incline-bench-press': ['Pecho superior', 'Deltoide anterior'],
  'decline-bench-press': ['Pecho inferior'],
  'db-bench-press': ['Pecho medio', 'Pecho inferior', 'Deltoide anterior'],
  'db-incline-press': ['Pecho superior', 'Deltoide anterior'],
  'chest-press-machine': ['Pecho medio', 'Pecho inferior', 'Deltoide anterior'],
  'converging-chest-press': ['Pecho medio', 'Pecho inferior', 'Deltoide anterior'],
  'multi-press': ['Pecho medio', 'Deltoide anterior'],
  'push-up': ['Pecho medio', 'Pecho inferior', 'Deltoide anterior'],
  dips: ['Pecho inferior', 'Deltoide anterior'],
  'close-grip-bench': ['Pecho medio', 'Deltoide anterior'],
  'assisted-dips': ['Pecho inferior', 'Deltoide anterior'],

  deadlift: ['Espalda media', 'Glúteo mayor'],
  'pull-up': ['Dorsal'],
  'chin-up': ['Dorsal'],
  'lat-pulldown': ['Dorsal'],
  'diverging-lat-pulldown': ['Dorsal'],
  'assisted-pull-up': ['Dorsal'],
  'straight-arm-pulldown': ['Dorsal'],
  'barbell-row': ['Dorsal', 'Espalda media', 'Deltoide posterior'],
  'db-row': ['Dorsal'],
  'seated-cable-row': ['Dorsal', 'Espalda media'],
  't-bar-row': ['Dorsal', 'Espalda media'],
  't-bar-row-machine': ['Dorsal', 'Espalda media'],
  'machine-row': ['Dorsal', 'Espalda media'],
  'diverging-seated-row': ['Dorsal', 'Espalda media'],
  'low-row-plate': ['Dorsal'],
  'incline-lever-row': ['Dorsal', 'Espalda media'],
  'high-row': ['Espalda media', 'Deltoide posterior'],
  'back-extension': ['Glúteo mayor'],
  'romanian-deadlift': ['Glúteo mayor'],
  'power-clean': ['Glúteo mayor'],

  'overhead-press': ['Deltoide anterior', 'Deltoide lateral'],
  'db-shoulder-press': ['Deltoide anterior', 'Deltoide lateral'],
  'machine-shoulder-press': ['Deltoide anterior', 'Deltoide lateral'],
  'converging-shoulder-press': ['Deltoide anterior', 'Deltoide lateral'],
  'lateral-raise': ['Deltoide lateral'],
  'cable-lateral-raise': ['Deltoide lateral'],
  'machine-lateral-raise': ['Deltoide lateral'],
  'front-raise': ['Deltoide anterior'],
  'rear-delt-fly': ['Deltoide posterior'],
  'machine-rear-delt-fly': ['Deltoide posterior'],
  'face-pull': ['Deltoide posterior', 'Espalda media'],
  'upright-row': ['Deltoide lateral'],

  'hammer-curl': ['Braquial'],
  'incline-db-curl': ['Bíceps cabeza larga'],
  'preacher-curl': ['Bíceps cabeza corta'],
  'machine-biceps-curl': ['Bíceps cabeza corta'],

  'overhead-triceps-ext': ['Tríceps cabeza larga'],
  'skull-crusher': ['Tríceps cabeza larga'],
  'triceps-pushdown': ['Tríceps cabezas lateral y medial'],
  'db-kickback': ['Tríceps cabezas lateral y medial'],

  squat: ['Vastos', 'Glúteo mayor'],
  'front-squat': ['Vastos', 'Glúteo mayor'],
  'hack-squat': ['Vastos', 'Glúteo mayor'],
  'leg-press': ['Vastos', 'Glúteo mayor'],
  'pendulum-squat': ['Vastos', 'Glúteo mayor'],
  'belt-squat': ['Vastos', 'Glúteo mayor'],
  'goblet-squat': ['Vastos', 'Glúteo mayor'],
  'bulgarian-split-squat': ['Vastos', 'Glúteo mayor', 'Glúteo medio'],
  lunge: ['Vastos', 'Glúteo mayor', 'Glúteo medio'],
  'leg-extension': ['Recto femoral', 'Vastos'],
  'reclining-leg-extension': ['Recto femoral'],
  'hip-adduction': ['Vastos'],
  'db-romanian-deadlift': ['Glúteo mayor'],
  'hip-thrust': ['Glúteo mayor'],
  'machine-hip-thrust': ['Glúteo mayor'],
  'standing-hip-thrust-machine': ['Glúteo mayor'],
  'glute-kickback': ['Glúteo mayor'],
  'machine-glute-kickback': ['Glúteo mayor'],
  'kettlebell-swing': ['Glúteo mayor'],
  'hip-abduction': ['Glúteo medio'],
  'standing-calf-raise': ['Gastrocnemio'],
  'leg-press-calf-raise': ['Gastrocnemio'],
  'seated-calf-raise': ['Sóleo'],

  crunch: ['Recto abdominal'],
  'cable-crunch': ['Recto abdominal'],
  'machine-crunch': ['Recto abdominal'],
  'hanging-leg-raise': ['Recto abdominal'],
  'ab-wheel': ['Recto abdominal'],
  'russian-twist': ['Oblicuos'],
  'rotary-torso': ['Oblicuos'],
}

const PULL_GRIPS: Partial<Record<Grip, Region[]>> = {
  abierto: ['Espalda media', 'Dorsal', 'Deltoide posterior'],
  prono: ['Espalda media', 'Dorsal', 'Deltoide posterior'],
  cerrado: ['Dorsal'],
  neutro: ['Dorsal'],
  supino: ['Dorsal', 'Bíceps cabeza corta'],
}
const PRESS_GRIPS: Partial<Record<Grip, Region[]>> = {
  abierto: ['Pecho medio', 'Pecho inferior'],
  cerrado: ['Pecho medio', 'Deltoide anterior', 'Tríceps cabezas lateral y medial'],
}
const CURL_GRIPS: Partial<Record<Grip, Region[]>> = {
  abierto: ['Bíceps cabeza corta'],
  cerrado: ['Bíceps cabeza larga'],
  supino: ['Bíceps cabeza larga', 'Bíceps cabeza corta'],
  neutro: ['Braquial'],
  cuerda: ['Braquial'],
  prono: ['Braquial'],
}

/**
 * Cómo cambia el agarre las partes trabajadas. Solo sustituye las partes de los músculos que nombra; el resto sigue
 * con `REGION_FOCUS`. Orientativo (biomecánica y EMG, ver docs/coach-evidence.md): no puntúa.
 */
export const GRIP_REGION_FOCUS: Record<string, Partial<Record<Grip, Region[]>>> = {
  'lat-pulldown': PULL_GRIPS,
  'diverging-lat-pulldown': PULL_GRIPS,
  'pull-up': PULL_GRIPS,
  'assisted-pull-up': PULL_GRIPS,
  'barbell-row': PULL_GRIPS,
  'seated-cable-row': PULL_GRIPS,
  'machine-row': PULL_GRIPS,
  't-bar-row': PULL_GRIPS,
  't-bar-row-machine': PULL_GRIPS,
  'db-row': PULL_GRIPS,
  'bench-press': PRESS_GRIPS,
  'incline-bench-press': { ...PRESS_GRIPS, abierto: ['Pecho superior'], cerrado: ['Pecho superior', 'Deltoide anterior', 'Tríceps cabezas lateral y medial'] },
  'multi-press': PRESS_GRIPS,
  'barbell-curl': CURL_GRIPS,
  'ez-curl': CURL_GRIPS,
  'cable-curl': CURL_GRIPS,
  'preacher-curl': { ...CURL_GRIPS, supino: ['Bíceps cabeza corta'] },
}

const regionMuscle = (r: Region) => (Object.entries(REGIONS) as [TrackedMuscle, readonly Region[]][]).find(([, rs]) => rs.includes(r))![0]

/** Partes en las que se centra un ejercicio con un agarre (las del agarre mandan en los músculos que nombran). */
export function regionFocus(exerciseId: string, grip?: Grip | null): Region[] {
  const base = REGION_FOCUS[exerciseId] ?? []
  const byGrip = grip ? GRIP_REGION_FOCUS[exerciseId]?.[grip] : undefined
  if (!byGrip) return base
  const touched = new Set(byGrip.map(regionMuscle))
  return [...base.filter((r) => !touched.has(regionMuscle(r))), ...byGrip]
}

export type RegionWeights = Partial<Record<Region, number>>

/** Peso de cada parte de músculo en un ejercicio (la suma por músculo = su peso en el perfil). */
export function exerciseRegions(ex: Pick<Exercise, 'id' | 'muscleGroup'> | undefined, exerciseId: string, grip?: Grip | null): RegionWeights {
  const focus = regionFocus(exerciseId, grip)
  const out: RegionWeights = {}
  for (const [muscle, weight] of Object.entries(exerciseProfile(ex, exerciseId).muscles) as [TrackedMuscle, number][]) {
    const all: readonly Region[] = (REGIONS as Partial<Record<TrackedMuscle, readonly Region[]>>)[muscle] ?? []
    if (all.length === 0) continue
    const picked = all.filter((r) => focus.includes(r))
    const parts = picked.length ? picked : all
    for (const r of parts) out[r] = (out[r] ?? 0) + weight / parts.length
  }
  return out
}

const LOWER_GROUPS: MuscleGroup[] = ['Cuádriceps', 'Isquiotibiales', 'Glúteos', 'Gemelos', 'Aductores', 'Lumbar']

function isTracked(m: MuscleGroup): m is TrackedMuscle {
  return (TRACKED_MUSCLES as readonly string[]).includes(m)
}

export function exerciseProfile(ex: Pick<Exercise, 'id' | 'muscleGroup'> | undefined, exerciseId: string): ExerciseProfile {
  const known = PROFILES[exerciseId]
  if (known) return known
  if (!ex) return P({})
  return P(isTracked(ex.muscleGroup) ? { [ex.muscleGroup]: 1 } : {}, false, LOWER_GROUPS.includes(ex.muscleGroup))
}

/** Incremento de peso por defecto según material y tren. null = progresar solo en reps. */
export function defaultIncrementKg(equipment: Equipment | undefined, lower: boolean): number | null {
  switch (equipment) {
    case 'Peso corporal':
      return null
    case 'Mancuernas':
    case 'Kettlebell':
      return 2
    case 'Barra':
    case 'Máquina':
    case 'Polea':
      return lower ? 5 : 2.5
    default:
      return 2.5
  }
}

/** Zona del dibujo del cuerpo: una parte de músculo o, si el músculo no tiene partes, el músculo entero. */
export type BodyZone = Region | Exclude<TrackedMuscle, keyof typeof REGIONS>

/** Músculo al que pertenece una zona del dibujo. */
export function zoneMuscle(z: BodyZone): TrackedMuscle {
  for (const [m, rs] of Object.entries(REGIONS) as [TrackedMuscle, readonly Region[]][]) if (rs.includes(z as Region)) return m
  return z as TrackedMuscle
}

/** Peso de cada zona del dibujo en un ejercicio (partes según ejercicio y agarre; músculos sin partes, enteros). */
export function zoneWeights(ex: Pick<Exercise, 'id' | 'muscleGroup'> | undefined, exerciseId: string, grip?: Grip | null): Partial<Record<BodyZone, number>> {
  const out: Partial<Record<BodyZone, number>> = { ...exerciseRegions(ex, exerciseId, grip) }
  for (const [m, w] of Object.entries(exerciseProfile(ex, exerciseId).muscles) as [TrackedMuscle, number][]) if (!(m in REGIONS)) out[m as BodyZone] = w
  return out
}
