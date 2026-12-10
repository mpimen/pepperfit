import type { Equipment, Exercise, MuscleGroup } from '../db/types'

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
] as const satisfies readonly MuscleGroup[]
export type TrackedMuscle = (typeof TRACKED_MUSCLES)[number]

/** Músculos "grandes" a los que se exige volumen semanal mínimo. Antebrazo/gemelos/abs son opcionales. */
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

  deadlift: P({ Espalda: 1, Isquiotibiales: 1, Glúteos: 1, Antebrazo: 0.5 }, true, true),
  'pull-up': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'chin-up': P({ Espalda: 1, Bíceps: 1 }, true),
  'lat-pulldown': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'barbell-row': P({ Espalda: 1, Bíceps: 0.5, Hombros: 0.5 }, true),
  'db-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'seated-cable-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  't-bar-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'machine-row': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'straight-arm-pulldown': P({ Espalda: 1 }),
  'back-extension': P({ Espalda: 0.5, Glúteos: 0.5, Isquiotibiales: 0.5 }, false, true),
  shrug: P({ Espalda: 1 }),

  'overhead-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'db-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'machine-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'lateral-raise': P({ Hombros: 1 }),
  'cable-lateral-raise': P({ Hombros: 1 }),
  'front-raise': P({ Hombros: 1 }),
  'rear-delt-fly': P({ Hombros: 1 }),
  'face-pull': P({ Hombros: 1, Espalda: 0.5 }),
  'upright-row': P({ Hombros: 1, Espalda: 0.5 }),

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

  squat: P({ Cuádriceps: 1, Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'front-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'hack-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'leg-press': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'leg-extension': P({ Cuádriceps: 1 }, false, true),
  'bulgarian-split-squat': P({ Cuádriceps: 1, Glúteos: 1 }, true, true),
  lunge: P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'goblet-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'romanian-deadlift': P({ Isquiotibiales: 1, Glúteos: 1, Espalda: 0.5 }, true, true),
  'db-romanian-deadlift': P({ Isquiotibiales: 1, Glúteos: 1 }, true, true),
  'lying-leg-curl': P({ Isquiotibiales: 1 }, false, true),
  'seated-leg-curl': P({ Isquiotibiales: 1 }, false, true),
  'hip-thrust': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'glute-kickback': P({ Glúteos: 1 }, false, true),
  'hip-abduction': P({ Glúteos: 1 }, false, true),
  'hip-adduction': P({ Cuádriceps: 0.5 }, false, true),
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
  'high-row': P({ Espalda: 1, Bíceps: 0.5, Hombros: 0.5 }, true),
  't-bar-row-machine': P({ Espalda: 1, Bíceps: 0.5 }, true),
  'converging-shoulder-press': P({ Hombros: 1, Tríceps: 0.5 }, true),
  'assisted-dips': P({ Tríceps: 1, Pecho: 0.5, Hombros: 0.5 }, true),
  'pendulum-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'belt-squat': P({ Cuádriceps: 1, Glúteos: 0.5 }, true, true),
  'machine-hip-thrust': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'standing-hip-thrust-machine': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),

  'kettlebell-swing': P({ Glúteos: 1, Isquiotibiales: 0.5 }, true, true),
  'farmers-walk': P({ Antebrazo: 1, Espalda: 0.5 }, true),
  'power-clean': P({ Glúteos: 0.5, Cuádriceps: 0.5, Isquiotibiales: 0.5, Espalda: 0.5 }, true, true),
}

const LOWER_GROUPS: MuscleGroup[] = ['Cuádriceps', 'Isquiotibiales', 'Glúteos', 'Gemelos']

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
