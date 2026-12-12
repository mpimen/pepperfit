import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { db } from './schema'
import { getFinishedWorkoutsDesc, getSettings } from './repo'
import type { Exercise } from './types'

export function useExercises() {
  return useLiveQuery(() => db.exercises.toArray().then((l) => l.sort((a, b) => a.name.localeCompare(b.name, 'es'))), [])
}

export function useExerciseMap(): Map<string, Exercise> | undefined {
  const list = useExercises()
  return useMemo(() => (list ? new Map(list.map((e) => [e.id, e])) : undefined), [list])
}

export function useRoutines() {
  return useLiveQuery(() => db.routines.toArray().then((l) => l.sort((a, b) => a.createdAt - b.createdAt)), [])
}

export function useFinishedWorkouts() {
  return useLiveQuery(getFinishedWorkoutsDesc, [])
}

/** `null` = cargado y no hay entreno activo; `undefined` = cargando. */
export function useActiveWorkout() {
  return useLiveQuery(() => db.workouts.where('status').equals('active').first().then((w) => w ?? null), [])
}

export function useSettings() {
  return useLiveQuery(getSettings, [])
}

/** Fotos propias como URLs de objeto (id de ejercicio → url). Se liberan al cambiar o al desmontar. */
export function useCustomPhotoUrls(): Map<string, string> {
  const rows = useLiveQuery(() => db.photos.toArray(), [])
  const urls = useMemo(() => new Map((rows ?? []).map((p) => [p.exerciseId, URL.createObjectURL(p.blob)])), [rows])
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls])
  return urls
}
