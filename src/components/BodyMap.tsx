import type { ReactNode } from 'react'
import { zoneMuscle, type BodyZone, type TrackedMuscle } from '../coach/muscles'
import type { Finding } from '../coach/rating'

export type BodySex = 'hombre' | 'mujer'
export interface BodyMuscle {
  muscle: TrackedMuscle
  level: Finding['level']
  sets: number
}

/** Colores por valoración; `info` (músculos opcionales) en azul si se trabajan y gris si no. */
export const LEVEL_FILL: Record<Finding['level'] | 'none', string> = {
  good: 'var(--color-level-good)',
  warn: 'var(--color-level-warn)',
  bad: 'var(--color-level-bad)',
  info: 'var(--color-level-info)',
  none: 'var(--color-level-none)',
}

export function muscleFill(m: BodyMuscle | undefined): string {
  if (!m) return LEVEL_FILL.none
  if (m.level === 'info') return m.sets > 0 ? LEVEL_FILL.info : LEVEL_FILL.none
  return LEVEL_FILL[m.level]
}

interface Shape {
  sh: number // hombro (centro del deltoides)
  chest: number // ancho de pecho / axila
  waist: number
  hip: number
  thigh: number // grosor del muslo
}
export const BODY: Record<BodySex, Shape> = {
  hombre: { sh: 40, chest: 34, waist: 25, hip: 28, thigh: 26 },
  mujer: { sh: 34, chest: 29, waist: 21, hip: 31, thigh: 28 },
}

const CX = 80
type Side = 1 | -1
const X = (s: Side, dx: number) => CX + s * dx
const both = (draw: (s: Side) => ReactNode) => (
  <>
    {draw(-1)}
    {draw(1)}
  </>
)

/** Línea gruesa con extremos redondeados (miembros y músculos alargados). */
function Bar({ s, a, b, w, fill }: { s: Side; a: [number, number]; b: [number, number]; w: number; fill: string }) {
  return <line x1={X(s, a[0])} y1={a[1]} x2={X(s, b[0])} y2={b[1]} stroke={fill} strokeWidth={w} strokeLinecap="round" />
}

export function Silhouette({ b, sex, tone = 'var(--color-body)' }: { b: Shape; sex: BodySex; tone?: string }) {
  const c = tone
  const torso = `M${X(-1, b.sh - 8)},50 L${X(1, b.sh - 8)},50 C${X(1, b.sh)},52 ${X(1, b.chest + 2)},68 ${X(1, b.chest)},92
    C${X(1, b.chest - 3)},120 ${X(1, b.waist)},140 ${X(1, b.waist)},152 C${X(1, b.waist)},162 ${X(1, b.hip)},170 ${X(1, b.hip)},186
    L${X(-1, b.hip)},186 C${X(-1, b.hip)},170 ${X(-1, b.waist)},162 ${X(-1, b.waist)},152 C${X(-1, b.waist)},140 ${X(-1, b.chest - 3)},120 ${X(-1, b.chest)},92
    C${X(-1, b.chest + 2)},68 ${X(-1, b.sh)},52 ${X(-1, b.sh - 8)},50 Z`
  return (
    <g>
      {sex === 'mujer' && <path d={`M${CX - 15},28 C${CX - 17},6 ${CX + 17},6 ${CX + 15},28 L${CX + 17},46 L${CX - 17},46 Z`} fill="var(--color-body-hair)" />}
      <ellipse cx={CX} cy={26} rx={12.5} ry={15.5} fill={c} />
      <rect x={CX - 6.5} y={36} width={13} height={18} rx={4} fill={c} />
      <path d={torso} fill={c} />
      {both((s) => (
        <g key={s}>
          <Bar s={s} a={[b.sh, 62]} b={[b.sh + 8, 132]} w={17} fill={c} />
          <Bar s={s} a={[b.sh + 8, 132]} b={[b.sh + 14, 196]} w={14} fill={c} />
          <circle cx={X(s, b.sh + 15)} cy={206} r={7} fill={c} />
          <Bar s={s} a={[b.hip - 13, 182]} b={[15, 268]} w={b.thigh} fill={c} />
          <Bar s={s} a={[15, 268]} b={[13, 340]} w={17} fill={c} />
          <ellipse cx={X(s, 15)} cy={348} rx={8} ry={4.5} fill={c} />
        </g>
      ))}
    </g>
  )
}

/** Zona tocable de un músculo (una o varias formas). */
function Zone({
  muscle,
  data,
  selected,
  onSelect,
  children,
}: {
  muscle: TrackedMuscle
  data: Map<TrackedMuscle, BodyMuscle>
  selected: TrackedMuscle | null
  onSelect: (m: TrackedMuscle) => void
  children: (fill: string) => ReactNode
}) {
  const m = data.get(muscle)
  const fill = muscleFill(m)
  const on = selected === muscle
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${muscle}${m ? `: ${m.sets} series por semana` : ''}`}
      aria-pressed={on}
      className="cursor-pointer outline-none"
      style={{ opacity: selected && !on ? 0.45 : 1, transition: 'opacity 150ms' }}
      onClick={() => onSelect(muscle)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(muscle))}
    >
      {children(fill)}
    </g>
  )
}

/** Cada zona es una parte del músculo (o el músculo, si no tiene partes); quien dibuja decide su color. */
export type ZoneFn = (zone: BodyZone, children: (fill: string) => ReactNode) => ReactNode

export function Front({ b, sex, zone }: { b: Shape; sex: BodySex; zone: ZoneFn }) {
  const f = sex === 'mujer' ? 4 : 0
  return (
    <>
      {zone('Trapecio', (fill) => both((s) => <path key={s} d={`M${X(s, 6.5)},44 L${X(s, b.sh - 8)},55 L${X(s, 6.5)},55 Z`} fill={fill} />))}
      {zone('Deltoide anterior', (fill) => both((s) => <ellipse key={s} cx={X(s, b.sh - 4)} cy={66} rx={6} ry={10.5} fill={fill} />))}
      {zone('Deltoide lateral', (fill) => both((s) => <ellipse key={s} cx={X(s, b.sh + 3)} cy={64} rx={5} ry={10} fill={fill} />))}
      {zone('Pecho superior', (fill) =>
        both((s) => <path key={s} d={`M${X(s, 2)},${58 + f} L${X(s, b.chest - 5)},${59 + f} Q${X(s, b.chest)},${64 + f} ${X(s, b.chest - 1)},${71 + f} L${X(s, 2)},${71 + f} Z`} fill={fill} />),
      )}
      {zone('Pecho medio', (fill) =>
        both((s) => <path key={s} d={`M${X(s, 2)},${72.5 + f} L${X(s, b.chest - 1)},${72.5 + f} Q${X(s, b.chest + 1)},${77 + f} ${X(s, b.chest - 2)},${82 + f} L${X(s, 2)},${82 + f} Z`} fill={fill} />),
      )}
      {zone('Pecho inferior', (fill) =>
        both((s) => <path key={s} d={`M${X(s, 2)},${83.5 + f} L${X(s, b.chest - 2)},${83.5 + f} Q${X(s, 14)},${98 + f} ${X(s, 2)},${90 + f} Z`} fill={fill} />),
      )}
      {zone('Bíceps cabeza corta', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh - 1, 80]} b={[b.sh + 4, 118]} w={5.5} fill={fill} />))}
      {zone('Bíceps cabeza larga', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh + 4, 79]} b={[b.sh + 8.5, 117]} w={5.5} fill={fill} />))}
      {zone('Braquial', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh + 5, 120]} b={[b.sh + 8, 131]} w={8} fill={fill} />))}
      {zone('Antebrazo', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh + 9.5, 144]} b={[b.sh + 13, 186]} w={10} fill={fill} />))}
      {zone('Recto abdominal', (fill) => <rect x={CX - (sex === 'mujer' ? 9 : 11)} y={100 + f} width={sex === 'mujer' ? 18 : 22} height={68 - f} rx={7} fill={fill} />)}
      {zone('Oblicuos', (fill) => both((s) => <Bar key={s} s={s} a={[(sex === 'mujer' ? 14 : 16.5), 108 + f]} b={[(sex === 'mujer' ? 15 : 18), 156]} w={6} fill={fill} />))}
      {zone('Aductores', (fill) => both((s) => <Bar key={s} s={s} a={[6.5, 198]} b={[11, 236]} w={7} fill={fill} />))}
      {zone('Vastos', (fill) =>
        both((s) => (
          <g key={s}>
            <Bar s={s} a={[b.hip - 5, 204]} b={[20, 254]} w={7} fill={fill} />
            <Bar s={s} a={[11, 236]} b={[12.5, 260]} w={8} fill={fill} />
          </g>
        )),
      )}
      {zone('Recto femoral', (fill) => both((s) => <Bar key={s} s={s} a={[b.hip - 13, 200]} b={[15.5, 250]} w={7} fill={fill} />))}
      {zone('Gastrocnemio', (fill) => both((s) => <Bar key={s} s={s} a={[17.5, 284]} b={[16, 316]} w={9} fill={fill} />))}
    </>
  )
}

export function Back({ b, zone }: { b: Shape; zone: ZoneFn }) {
  return (
    <>
      {zone('Dorsal', (fill) =>
        both((s) => <path key={s} d={`M${X(s, 9)},92 L${X(s, b.chest - 2)},76 Q${X(s, b.chest - 2)},112 ${X(s, b.waist + 1)},140 L${X(s, 9)},128 Z`} fill={fill} />),
      )}
      {zone('Espalda media', (fill) => <path d={`M${X(-1, 10)},71 L${X(1, 10)},71 L${X(1, b.chest - 8)},78 L${CX},104 L${X(-1, b.chest - 8)},78 Z`} fill={fill} />)}
      {zone('Trapecio', (fill) => <path d={`M${CX},44 L${X(1, b.sh - 7)},57 L${X(1, 9)},69.5 L${X(-1, 9)},69.5 L${X(-1, b.sh - 7)},57 Z`} fill={fill} />)}
      {zone('Lumbar', (fill) => <rect x={CX - 8} y={130} width={16} height={40} rx={5} fill={fill} />)}
      {zone('Deltoide posterior', (fill) => both((s) => <ellipse key={s} cx={X(s, b.sh - 4)} cy={66} rx={6} ry={10.5} fill={fill} />))}
      {zone('Deltoide lateral', (fill) => both((s) => <ellipse key={s} cx={X(s, b.sh + 3)} cy={64} rx={5} ry={10} fill={fill} />))}
      {zone('Tríceps cabeza larga', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh - 1, 78]} b={[b.sh + 3.5, 124]} w={6} fill={fill} />))}
      {zone('Tríceps cabezas lateral y medial', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh + 4.5, 76]} b={[b.sh + 9, 122]} w={6} fill={fill} />))}
      {zone('Antebrazo', (fill) => both((s) => <Bar key={s} s={s} a={[b.sh + 9.5, 144]} b={[b.sh + 13, 186]} w={10} fill={fill} />))}
      {zone('Glúteo mayor', (fill) => both((s) => <ellipse key={s} cx={X(s, b.hip / 2 + 1)} cy={191} rx={b.hip / 2} ry={14} fill={fill} />))}
      {zone('Glúteo medio', (fill) => both((s) => <ellipse key={s} cx={X(s, b.hip - 6)} cy={174} rx={7} ry={6} fill={fill} />))}
      {zone('Isquiotibiales', (fill) => both((s) => <Bar key={s} s={s} a={[b.hip - 12.5, 214]} b={[15.5, 260]} w={b.thigh - 8} fill={fill} />))}
      {zone('Gastrocnemio', (fill) => both((s) => <Bar key={s} s={s} a={[15, 282]} b={[14, 306]} w={14} fill={fill} />))}
      {zone('Sóleo', (fill) => both((s) => <Bar key={s} s={s} a={[14, 308]} b={[13.5, 324]} w={10} fill={fill} />))}
    </>
  )
}

/** Cuerpo de frente y de espalda con cada músculo coloreado por su valoración. Tocar un músculo lo selecciona. */
export function BodyMap({
  muscles,
  sex,
  selected,
  onSelect,
}: {
  muscles: BodyMuscle[]
  sex: BodySex
  selected: TrackedMuscle | null
  onSelect: (m: TrackedMuscle) => void
}) {
  const data = new Map(muscles.map((m) => [m.muscle, m]))
  const b = BODY[sex]
  const zone: ZoneFn = (z, children) => (
    <Zone key={z} muscle={zoneMuscle(z)} data={data} selected={selected} onSelect={onSelect}>
      {children}
    </Zone>
  )
  return (
    <div className="grid grid-cols-2 gap-2">
      {(['Frente', 'Espalda'] as const).map((view) => (
        <figure key={view} className="flex flex-col items-center">
          <svg viewBox="0 0 160 360" className="h-auto w-full max-w-[150px]" role="group" aria-label={`Músculos, vista de ${view.toLowerCase()}`}>
            <Silhouette b={b} sex={sex} />
            {view === 'Frente' ? <Front b={b} sex={sex} zone={zone} /> : <Back b={b} zone={zone} />}
          </svg>
          <figcaption className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-faint">{view}</figcaption>
        </figure>
      ))}
    </div>
  )
}
