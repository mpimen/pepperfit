export type SetType = 'normal' | 'warmup' | 'dropset' | 'failure'

export const MUSCLE_GROUPS = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Bíceps',
  'Tríceps',
  'Antebrazo',
  'Cuádriceps',
  'Isquiotibiales',
  'Glúteos',
  'Gemelos',
  'Aductores',
  'Abdominales',
  'Trapecio',
  'Lumbar',
  'Cuerpo completo',
  'Cardio',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const EQUIPMENT = [
  'Barra',
  'Mancuernas',
  'Máquina',
  'Polea',
  'Peso corporal',
  'Kettlebell',
  'Banda',
  'Otro',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

/** Agarre o accesorio: el mismo ejercicio con otro agarre se registra y progresa por separado. */
export const GRIPS = ['abierto', 'cerrado', 'neutro', 'supino', 'prono', 'cuerda'] as const
export type Grip = (typeof GRIPS)[number]

interface Timestamps {
  createdAt: number
  updatedAt: number
}

export interface Exercise extends Timestamps {
  id: string
  name: string
  muscleGroup: MuscleGroup
  equipment: Equipment
  isCustom: boolean
}

/** Foto propia de un ejercicio; tiene prioridad sobre la del catálogo. */
export interface ExercisePhoto {
  exerciseId: string
  blob: Blob
  updatedAt: number
}

export interface RoutineExercise {
  id: string
  exerciseId: string
  sets: number
  repsMin: number | null
  repsMax: number | null
  restSeconds: number
  notes: string
  /** salto de peso propio; null = por defecto según material */
  incrementKg?: number | null
  /** null/ausente = sin especificar */
  grip?: Grip | null
  /** ejercicios seguidos con el mismo id forman una superserie */
  supersetId?: string | null
}

export interface Routine extends Timestamps {
  id: string
  name: string
  notes: string
  exercises: RoutineExercise[]
}

/** Valores de la sesión anterior, usados como sugerencia (placeholder). */
export interface SetSuggestion {
  weightKg: number | null
  reps: number | null
}

export interface WorkoutSet {
  id: string
  type: SetType
  weightKg: number | null
  reps: number | null
  completed: boolean
  /** reps en reserva al acabar la serie (0, 1, 2 o 3 = "3 o más"); opcional */
  rir?: number | null
  previous: SetSuggestion | null
  /** objetivo de hoy calculado por el entrenador (sobrecarga progresiva) */
  target?: SetSuggestion | null
}

export type ProgressionKind = 'increase' | 'reps' | 'hold' | 'stalled' | 'deload' | 'new' | 'bodyweight'

export interface CoachHint {
  kind: ProgressionKind
  message: string
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  restSeconds: number
  notes: string
  sets: WorkoutSet[]
  coach?: CoachHint | null
  grip?: Grip | null
  supersetId?: string | null
  /** foto del momento: nombre del ejercicio al terminar el entreno (los antiguos no lo tienen) */
  name?: string
  /** rango de reps de la rutina al empezar el entreno */
  repsMin?: number | null
  repsMax?: number | null
}

export type WorkoutStatus = 'active' | 'finished'

export interface Workout extends Timestamps {
  id: string
  routineId: string | null
  name: string
  status: WorkoutStatus
  startedAt: number
  finishedAt: number | null
  notes: string
  exercises: WorkoutExercise[]
}

export type Goal = 'hipertrofia' | 'fuerza' | 'mixto'

export interface WeekPlanItem {
  routineId: string
  timesPerWeek: number
}

export interface Settings {
  defaultRestSeconds: number
  goal: Goal
  progressionHints: boolean
  /** pedir el esfuerzo (RIR) de cada serie completada */
  trackRir: boolean
  /** vacío = todas las rutinas una vez por semana */
  weekPlan: WeekPlanItem[]
  /** timestamp de la última exportación de copia de seguridad */
  lastBackupAt: number | null
  /** solo para el dibujo del cuerpo en el Entrenador */
  sex: 'hombre' | 'mujer' | null
  /** para sumar tu peso en ejercicios de peso corporal (dominadas, fondos…) */
  bodyWeightKg: number | null
}

export const DEFAULT_SETTINGS: Settings = {
  defaultRestSeconds: 90,
  goal: 'mixto',
  progressionHints: true,
  trackRir: true,
  weekPlan: [],
  lastBackupAt: null,
  sex: null,
  bodyWeightKg: null,
}
