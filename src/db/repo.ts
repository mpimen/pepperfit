/**
 * Único punto de acceso a los datos. Si en el futuro hay sync en la nube,
 * se cambia aquí sin tocar las pantallas.
 */
import { db, ensureSeedExercises } from './schema'
import {
  DEFAULT_SETTINGS,
  type Equipment,
  type Exercise,
  type ExercisePhoto,
  type Grip,
  type MuscleGroup,
  type Routine,
  type RoutineExercise,
  type Settings,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from './types'
import { uid } from '../lib/id'
import { blobToDataUrl, dataUrlToBlob } from '../lib/photo'
import { previousSetsFor } from '../lib/suggestions'
import { occurrenceOf, sameVariant, type Variant } from '../lib/variant'
import { repRange } from '../coach/goals'
import { defaultIncrementKg, exerciseProfile } from '../coach/muscles'
import { computeProgression, progressionHistory, targetsForSetCount } from '../coach/progression'

// ---------- Ejercicios ----------

export async function createExercise(data: { name: string; muscleGroup: MuscleGroup; equipment: Equipment }) {
  const now = Date.now()
  const ex: Exercise = { id: uid(), ...data, name: data.name.trim(), isCustom: true, createdAt: now, updatedAt: now }
  await db.exercises.add(ex)
  return ex
}

export async function updateExercise(id: string, data: Partial<Pick<Exercise, 'name' | 'muscleGroup' | 'equipment'>>) {
  await db.exercises.update(id, { ...data, updatedAt: Date.now() })
}

/** Solo se pueden borrar ejercicios propios que no se usen en ningún entreno ni rutina. */
export async function deleteExercise(id: string): Promise<boolean> {
  const usedInWorkout = await db.workouts.filter((w) => w.exercises.some((e) => e.exerciseId === id)).count()
  const usedInRoutine = await db.routines.filter((r) => r.exercises.some((e) => e.exerciseId === id)).count()
  if (usedInWorkout + usedInRoutine > 0) return false
  await db.exercises.delete(id)
  await db.photos.delete(id)
  return true
}

// ---------- Rutinas ----------

export function newRoutineExercise(exerciseId: string, restSeconds: number): RoutineExercise {
  return { id: uid(), exerciseId, sets: 3, repsMin: null, repsMax: null, restSeconds, notes: '' }
}

export async function saveRoutine(r: Omit<Routine, 'createdAt' | 'updatedAt'> & { createdAt?: number }) {
  const now = Date.now()
  const routine: Routine = { ...r, name: r.name.trim() || 'Rutina sin nombre', createdAt: r.createdAt ?? now, updatedAt: now }
  await db.routines.put(routine)
  return routine
}

export async function deleteRoutine(id: string) {
  await db.routines.delete(id)
}

// ---------- Entrenos ----------

export async function getFinishedWorkoutsDesc(): Promise<Workout[]> {
  const all = await db.workouts.where('status').equals('finished').toArray()
  return all.sort((a, b) => b.startedAt - a.startedAt)
}

export async function getActiveWorkout() {
  return db.workouts.where('status').equals('active').first()
}

function emptySet(previous: WorkoutSet['previous'], type: WorkoutSet['type'] = 'normal'): WorkoutSet {
  return { id: uid(), type, weightKg: null, reps: null, completed: false, previous }
}

interface CoachCtx {
  settings: Settings
  exercises: Map<string, Exercise>
}

async function coachCtx(): Promise<CoachCtx> {
  const [settings, list] = await Promise.all([getSettings(), db.exercises.toArray()])
  return { settings, exercises: new Map(list.map((e) => [e.id, e])) }
}

/** Incremento efectivo de un ejercicio (propio de la rutina o por defecto según material). */
export function incrementFor(exercise: Exercise | undefined, exerciseId: string, re?: Pick<RoutineExercise, 'incrementKg'>): number | null {
  if (re?.incrementKg != null && re.incrementKg > 0) return re.incrementKg
  return defaultIncrementKg(exercise?.equipment, exerciseProfile(exercise, exerciseId).lower)
}

function buildWorkoutExercise(
  finishedDesc: Workout[],
  variant: Variant,
  routineId: string | null,
  occurrence: number,
  setCount: number,
  restSeconds: number,
  ctx: CoachCtx,
  re?: RoutineExercise,
): WorkoutExercise {
  const { exerciseId } = variant
  const grip = variant.grip ?? null
  const prev = previousSetsFor(finishedDesc, variant, routineId, occurrence) ?? []
  const n = Math.max(1, setCount)
  let targets: (WorkoutSet['target'])[] = Array.from({ length: n }, () => null)
  let coach: WorkoutExercise['coach'] = null
  if (ctx.settings.progressionHints) {
    const exercise = ctx.exercises.get(exerciseId)
    const p = computeProgression({
      ...progressionHistory(finishedDesc, variant, routineId, occurrence),
      repRange: repRange(ctx.settings.goal, re?.repsMin, re?.repsMax),
      incrementKg: incrementFor(exercise, exerciseId, re),
    })
    targets = targetsForSetCount(p.targets, n)
    coach = { kind: p.kind, message: p.message }
  }
  return {
    id: uid(),
    exerciseId,
    grip,
    supersetId: re?.supersetId ?? null,
    restSeconds,
    notes: re?.notes ?? '',
    coach,
    repsMin: re?.repsMin ?? null,
    repsMax: re?.repsMax ?? null,
    sets: Array.from({ length: n }, (_, i) => ({ ...emptySet(prev[i] ?? null), target: targets[i] })),
  }
}

export async function startWorkoutFromRoutine(routineId: string): Promise<Workout> {
  const routine = await db.routines.get(routineId)
  if (!routine) throw new Error('Rutina no encontrada')
  const [finished, ctx] = await Promise.all([getFinishedWorkoutsDesc(), coachCtx()])
  const now = Date.now()
  const workout: Workout = {
    id: uid(),
    routineId,
    name: routine.name,
    status: 'active',
    startedAt: now,
    finishedAt: null,
    notes: '',
    exercises: routine.exercises.map((re, i) =>
      buildWorkoutExercise(finished, re, routineId, occurrenceOf(routine.exercises, i), re.sets, re.restSeconds, ctx, re),
    ),
    createdAt: now,
    updatedAt: now,
  }
  await db.workouts.add(workout)
  return workout
}

export async function startEmptyWorkout(): Promise<Workout> {
  const now = Date.now()
  const hour = new Date(now).getHours()
  const name = hour < 12 ? 'Entreno de mañana' : hour < 20 ? 'Entreno de tarde' : 'Entreno de noche'
  const workout: Workout = {
    id: uid(),
    routineId: null,
    name,
    status: 'active',
    startedAt: now,
    finishedAt: null,
    notes: '',
    exercises: [],
    createdAt: now,
    updatedAt: now,
  }
  await db.workouts.add(workout)
  return workout
}

/** Construye bloques de ejercicio nuevos (con sugerencias de la última vez) para añadir a un entreno. */
export async function buildExercisesToAdd(workout: Workout, exerciseIds: string[]): Promise<WorkoutExercise[]> {
  const finished = (await getFinishedWorkoutsDesc()).filter((w) => w.id !== workout.id)
  const ctx = await coachCtx()
  const routine = workout.routineId ? await db.routines.get(workout.routineId) : undefined
  // si el ejercicio está en la rutina, se usa su agarre y su configuración
  const added: Variant[] = exerciseIds.map((exerciseId) => ({
    exerciseId,
    grip: routine?.exercises.find((r) => r.exerciseId === exerciseId)?.grip ?? null,
  }))
  const combined: Variant[] = [...workout.exercises, ...added]
  return added.map((v, i) => {
    const idx = workout.exercises.length + i
    const re = routine?.exercises.find((r) => sameVariant(r, v))
    const prev = previousSetsFor(finished, v, workout.routineId, occurrenceOf(combined, idx))
    return buildWorkoutExercise(finished, v, workout.routineId, occurrenceOf(combined, idx), prev?.length ?? 3, re?.restSeconds ?? ctx.settings.defaultRestSeconds, ctx, re)
  })
}

/**
 * Cambia el agarre de un ejercicio del entreno en curso. Lo apuntado (kg, reps, ✓, tipo, RIR) se conserva;
 * "Anterior", los objetivos y el consejo del entrenador se recalculan para la nueva variante.
 */
export async function regripExercise(workout: Workout, idx: number, grip: Grip | null): Promise<WorkoutExercise> {
  const current = workout.exercises[idx]
  const finished = (await getFinishedWorkoutsDesc()).filter((w) => w.id !== workout.id)
  const ctx = await coachCtx()
  const routine = workout.routineId ? await db.routines.get(workout.routineId) : undefined
  const variant: Variant = { exerciseId: current.exerciseId, grip }
  const list: Variant[] = workout.exercises.map((e, j) => (j === idx ? variant : e))
  const re = routine?.exercises.find((r) => sameVariant(r, variant)) ?? routine?.exercises.find((r) => r.exerciseId === current.exerciseId)
  const fresh = buildWorkoutExercise(finished, variant, workout.routineId, occurrenceOf(list, idx), current.sets.length, current.restSeconds, ctx, re)
  return {
    ...current,
    grip,
    coach: fresh.coach,
    sets: current.sets.map((s, k) => ({ ...s, previous: fresh.sets[k]?.previous ?? null, target: fresh.sets[k]?.target ?? null })),
  }
}

export function newSetFor(ex: WorkoutExercise): WorkoutSet {
  const last = ex.sets[ex.sets.length - 1]
  return emptySet(null, last?.type === 'warmup' ? 'normal' : (last?.type ?? 'normal'))
}

export async function saveWorkout(w: Workout) {
  await db.workouts.put({ ...w, updatedAt: Date.now() })
}

export async function discardWorkout(id: string) {
  await db.workouts.delete(id)
}

export async function deleteWorkout(id: string) {
  await db.workouts.delete(id)
}

/** Quita series no completadas y ejercicios vacíos; marca como terminado. */
export function cleanWorkout(w: Workout): Workout {
  return {
    ...w,
    exercises: w.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.completed) }))
      .filter((e) => e.sets.length > 0),
  }
}

export async function finishWorkout(w: Workout): Promise<Workout> {
  const now = Date.now()
  const clean = cleanWorkout(w)
  // se congela el nombre de cada ejercicio: si luego se renombra o cambia la rutina, el historial sigue igual
  const exercises = await db.exercises.bulkGet(clean.exercises.map((e) => e.exerciseId))
  const done: Workout = {
    ...clean,
    exercises: clean.exercises.map((e, i) => ({ ...e, name: e.name ?? exercises[i]?.name })),
    status: 'finished',
    finishedAt: w.finishedAt ?? now,
    updatedAt: now,
  }
  await db.workouts.put(done)
  return done
}

/** ¿La estructura del entreno (ejercicios / nº series) difiere de la rutina? */
export function routineDiffers(routine: Routine, w: Workout): boolean {
  if (routine.exercises.length !== w.exercises.length) return true
  return routine.exercises.some(
    (re, i) => !sameVariant(re, w.exercises[i]) || re.sets !== w.exercises[i].sets.length || (re.supersetId ?? null) !== (w.exercises[i].supersetId ?? null),
  )
}

export async function updateRoutineFromWorkout(routineId: string, w: Workout) {
  const routine = await db.routines.get(routineId)
  if (!routine) return
  const exercises: RoutineExercise[] = w.exercises.map((we, i) => {
    const existing =
      routine.exercises[i]?.exerciseId === we.exerciseId
        ? routine.exercises[i]
        : (routine.exercises.find((r) => sameVariant(r, we)) ?? routine.exercises.find((r) => r.exerciseId === we.exerciseId))
    return {
      id: existing?.id ?? uid(),
      exerciseId: we.exerciseId,
      grip: we.grip ?? null,
      supersetId: we.supersetId ?? null,
      sets: we.sets.length,
      repsMin: existing?.repsMin ?? null,
      repsMax: existing?.repsMax ?? null,
      incrementKg: existing?.incrementKg ?? null,
      restSeconds: we.restSeconds,
      notes: we.notes,
    }
  })
  await db.routines.put({ ...routine, exercises, updatedAt: Date.now() })
}

export async function createRoutineFromWorkout(w: Workout, name: string) {
  return saveRoutine({
    id: uid(),
    name,
    notes: '',
    exercises: w.exercises.map((we) => ({
      id: uid(),
      exerciseId: we.exerciseId,
      grip: we.grip ?? null,
      supersetId: we.supersetId ?? null,
      sets: we.sets.length,
      repsMin: null,
      repsMax: null,
      restSeconds: we.restSeconds,
      notes: we.notes,
    })),
  })
}

// ---------- Ajustes ----------

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.toArray()
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS }
  for (const r of rows) s[r.key] = r.value
  return s as unknown as Settings
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value })
}

// ---------- Fotos propias ----------

export async function setExercisePhoto(exerciseId: string, blob: Blob) {
  await db.photos.put({ exerciseId, blob, updatedAt: Date.now() })
}

export async function removeExercisePhoto(exerciseId: string) {
  await db.photos.delete(exerciseId)
}

// ---------- Copia de seguridad ----------

export interface BackupFile {
  app: 'pepperfit'
  /** 1 = sin fotos; 2 = con fotos propias (`photos`). Al importar se aceptan las dos. */
  version: 1 | 2
  exportedAt: string
  exercises: Exercise[]
  routines: Routine[]
  workouts: Workout[]
  /** fotos propias como imagen en base64 (solo versión 2) */
  photos?: { exerciseId: string; dataUrl: string; updatedAt: number }[]
  settings: { key: string; value: unknown }[]
}

export async function exportAll(): Promise<BackupFile> {
  return {
    app: 'pepperfit',
    version: 2,
    exportedAt: new Date().toISOString(),
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    workouts: await db.workouts.toArray(),
    settings: await db.settings.toArray(),
    photos: await Promise.all(
      (await db.photos.toArray()).map(async (p) => ({ exerciseId: p.exerciseId, dataUrl: await blobToDataUrl(p.blob), updatedAt: p.updatedAt })),
    ),
  }
}

export async function importAll(data: unknown) {
  const b = data as Partial<BackupFile>
  if (b?.app !== 'pepperfit' || !Array.isArray(b.exercises) || !Array.isArray(b.routines) || !Array.isArray(b.workouts)) {
    throw new Error('El archivo no es una copia de seguridad válida de PepperFit')
  }
  // las fotos de una copia no son de fiar: solo se aceptan imágenes válidas (data URL jpeg/png/webp) de ejercicios de la copia
  const ids = new Set(b.exercises.map((e) => e.id))
  const photos: ExercisePhoto[] = []
  for (const p of Array.isArray(b.photos) ? b.photos : []) {
    const blob = dataUrlToBlob(p?.dataUrl)
    if (blob && typeof p.exerciseId === 'string' && ids.has(p.exerciseId)) photos.push({ exerciseId: p.exerciseId, blob, updatedAt: Number(p.updatedAt) || Date.now() })
  }
  await db.transaction('rw', [db.exercises, db.routines, db.workouts, db.settings, db.photos], async () => {
    await Promise.all([db.exercises.clear(), db.routines.clear(), db.workouts.clear(), db.settings.clear(), db.photos.clear()])
    await db.photos.bulkPut(photos)
    await db.exercises.bulkPut(b.exercises!)
    await db.routines.bulkPut(b.routines!)
    await db.workouts.bulkPut(b.workouts!)
    if (Array.isArray(b.settings)) await db.settings.bulkPut(b.settings)
  })
  // una copia antigua no incluye los ejercicios del catálogo añadidos después
  await ensureSeedExercises(db)
}
