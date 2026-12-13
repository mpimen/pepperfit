import { exerciseProfile, zoneMuscle, zoneWeights, type BodyZone, type TrackedMuscle } from '../coach/muscles'
import type { Exercise } from '../db/types'
import { BODY, Back, Front, Silhouette, type ZoneFn } from './BodyMap'

const PRIMARY = 'var(--color-muscle)'
const SECONDARY = 'var(--color-muscle-soft)'
const BODY_TONE = 'var(--color-body)'
const IDLE = 'var(--color-body-idle)'

/** Recorte (cuadrado) de la figura de 160×360 que mejor enseña cada músculo. */
const CROP: Record<TrackedMuscle, [x: number, y: number, size: number]> = {
  Pecho: [30, 42, 100],
  Espalda: [25, 38, 110],
  Hombros: [24, 36, 112],
  Abdominales: [35, 92, 90],
  Bíceps: [22, 56, 116],
  Tríceps: [22, 56, 116],
  Antebrazo: [22, 108, 116],
  Glúteos: [28, 152, 104],
  Cuádriceps: [26, 192, 108],
  Isquiotibiales: [26, 196, 108],
  Gemelos: [28, 262, 104],
  Aductores: [26, 180, 108],
  Trapecio: [26, 30, 108],
  Lumbar: [28, 100, 104],
}
const BACK_MUSCLES: TrackedMuscle[] = ['Espalda', 'Tríceps', 'Glúteos', 'Isquiotibiales', 'Gemelos', 'Trapecio', 'Lumbar']
const FULL_BODY: [number, number, number] = [-10, 0, 360]

/**
 * Dibujo del ejercicio: la figura del Entrenador con los músculos que trabaja coloreados
 * (el principal fuerte, los secundarios suaves). Sirve igual para el catálogo que para ejercicios propios.
 */
export function MuscleIcon({ exercise, className = '' }: { exercise: Pick<Exercise, 'id' | 'muscleGroup'>; className?: string }) {
  const weights = exerciseProfile(exercise, exercise.id).muscles
  const zones = zoneWeights(exercise, exercise.id)
  const worked = (Object.entries(weights) as [TrackedMuscle, number][]).filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1])
  const main = worked[0]?.[0]
  const top = worked[0]?.[1] ?? 0
  // fuerte: las partes de los músculos principales; suave: las de los secundarios
  const strong = (z: BodyZone) => (weights[zoneMuscle(z)] ?? 0) >= top
  const rear = !!main && (BACK_MUSCLES.includes(main) || (main === 'Hombros' && (zones['Deltoide posterior'] ?? 0) >= 0.5))
  const [x, y, size] = main ? CROP[main] : FULL_BODY
  const zone: ZoneFn = (z, children) => {
    const w = zones[z] ?? 0
    // sin músculos concretos (cuerpo completo, cardio): todo el cuerpo en tono suave
    return <g key={z}>{children(!main ? SECONDARY : w <= 0 ? IDLE : strong(z) ? PRIMARY : SECONDARY)}</g>
  }
  const b = BODY.hombre
  return (
    <svg viewBox={`${x} ${y} ${size} ${size}`} className={className} aria-hidden>
      <Silhouette b={b} sex="hombre" tone={BODY_TONE} />
      {rear ? <Back b={b} zone={zone} /> : <Front b={b} sex="hombre" zone={zone} />}
    </svg>
  )
}
