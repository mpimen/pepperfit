import { createContext, useContext, useState, type ReactNode } from 'react'
import { useCustomPhotoUrls } from '../db/hooks'
import { SEED_PHOTO_IDS } from '../db/seed-photos'
import type { Exercise } from '../db/types'

const PhotosContext = createContext<Map<string, string>>(new Map())

/** Una sola consulta a las fotos propias para toda la app. */
export function PhotosProvider({ children }: { children: ReactNode }) {
  return <PhotosContext.Provider value={useCustomPhotoUrls()}>{children}</PhotosContext.Provider>
}

/** Foto propia > foto del catálogo (incluida en la app, funciona sin conexión) > inicial del nombre. */
function useExercisePhoto(exercise: Pick<Exercise, 'id' | 'isCustom'> | undefined): string | undefined {
  const own = useContext(PhotosContext)
  if (!exercise) return undefined
  return own.get(exercise.id) ?? (!exercise.isCustom && SEED_PHOTO_IDS.has(exercise.id) ? `${import.meta.env.BASE_URL}exercises/${exercise.id}.webp` : undefined)
}

const SIZE = { sm: 'h-9 w-9 text-sm', md: 'h-12 w-12 text-base', lg: 'h-28 w-28 text-3xl' }

export function ExerciseThumb({ exercise, size = 'sm', className = '' }: { exercise: Pick<Exercise, 'id' | 'name' | 'isCustom'> | undefined; size?: keyof typeof SIZE; className?: string }) {
  const src = useExercisePhoto(exercise)
  const [failed, setFailed] = useState<string | null>(null)
  const box = `${SIZE[size]} shrink-0 overflow-hidden rounded-xl bg-field ${className}`
  if (src && failed !== src) {
    return <img src={src} alt="" loading="lazy" decoding="async" className={`${box} object-cover`} onError={() => setFailed(src)} />
  }
  return <div className={`${box} flex items-center justify-center font-bold text-ink-2`} aria-hidden>{exercise?.name[0] ?? '?'}</div>
}

/** ¿Tiene foto propia? (para ofrecer «Quitar foto»). */
export function useHasOwnPhoto(exerciseId: string): boolean {
  return useContext(PhotosContext).has(exerciseId)
}
