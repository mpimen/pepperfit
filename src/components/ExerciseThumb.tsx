import { createContext, useContext, useState, type ReactNode } from 'react'
import { useCustomPhotoUrls } from '../db/hooks'
import type { Exercise } from '../db/types'
import { MuscleIcon } from './MuscleIcon'

const PhotosContext = createContext<Map<string, string>>(new Map())

/** Una sola consulta a las fotos propias para toda la app. */
export function PhotosProvider({ children }: { children: ReactNode }) {
  return <PhotosContext.Provider value={useCustomPhotoUrls()}>{children}</PhotosContext.Provider>
}

const SIZE = { sm: 'h-11 w-11 text-sm', md: 'h-14 w-14 text-base', lg: 'h-28 w-28 text-3xl' }

/** Foto propia (si la has puesto) o, si no, el dibujo del músculo que trabaja el ejercicio. */
export function ExerciseThumb({
  exercise,
  size = 'sm',
  className = '',
}: {
  exercise: Pick<Exercise, 'id' | 'name' | 'muscleGroup'> | undefined
  size?: keyof typeof SIZE
  className?: string
}) {
  const src = useContext(PhotosContext).get(exercise?.id ?? '')
  const [failed, setFailed] = useState<string | null>(null)
  const box = `${SIZE[size]} shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-line ${className}`
  if (src && failed !== src) {
    return <img src={src} alt="" loading="lazy" decoding="async" className={`${box} object-cover`} onError={() => setFailed(src)} />
  }
  if (!exercise) return <div className={`${box} flex items-center justify-center font-bold text-ink-2`} aria-hidden>?</div>
  return <MuscleIcon exercise={exercise} className={box} />
}

/** ¿Tiene foto propia? (para ofrecer «Quitar foto»). */
export function useHasOwnPhoto(exerciseId: string): boolean {
  return useContext(PhotosContext).has(exerciseId)
}
