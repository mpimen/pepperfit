import { formatKg } from '../lib/format'

export interface ChartPoint {
  x: number
  y: number
  label: string
}

const scale = (points: ChartPoint[], W: number, H: number, P: number) => {
  const ys = points.map((p) => p.y)
  const min = Math.min(...ys)
  const max = Math.max(...ys)
  const span = max - min || 1
  const sx = (i: number) => P + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - 2 * P)
  const sy = (y: number) => H - P - ((y - min) / span) * (H - 2 * P)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
  return { sx, sy, d, min, max }
}

/** Gráfica de evolución en SVG (sin dependencias), con el área bajo la línea, el mínimo y el máximo. */
export function LineChart({ points, unit = 'kg' }: { points: ChartPoint[]; unit?: string }) {
  if (points.length < 2) return <p className="py-6 text-center text-sm text-faint">Necesitas al menos 2 sesiones para ver la evolución.</p>
  const W = 320
  const H = 140
  const P = 8
  const { sx, sy, d, min, max } = scale(points, W, H, P)
  const last = points[points.length - 1]
  const change = last.y - points[0].y
  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`De ${formatKg(points[0].y)} a ${formatKg(last.y)} ${unit}`}>
          <line x1={P} x2={W - P} y1={sy(max)} y2={sy(max)} className="stroke-line" strokeDasharray="3 4" />
          <line x1={P} x2={W - P} y1={sy(min)} y2={sy(min)} className="stroke-line" strokeDasharray="3 4" />
          <path d={`${d} L${sx(points.length - 1)},${H - P} L${sx(0)},${H - P} Z`} fill="var(--color-accent)" opacity={0.08} />
          <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <circle key={i} cx={sx(i)} cy={sy(p.y)} r={i === points.length - 1 ? 4.5 : 3} fill="var(--color-accent)" stroke="white" strokeWidth={1.5} />
          ))}
        </svg>
        <span className="absolute right-1 top-0 text-[10px] tabular-nums text-faint">{formatKg(max)}</span>
        <span className="absolute bottom-1 right-1 text-[10px] tabular-nums text-faint">{formatKg(min)}</span>
      </div>
      <figcaption className="mt-1 flex justify-between text-xs text-faint">
        <span>
          {points[0].label} · {formatKg(points[0].y)} {unit}
        </span>
        <span className={change > 0 ? 'font-semibold text-emerald-700' : ''}>
          {last.label} · {formatKg(last.y)} {unit}
          {change !== 0 && ` (${change > 0 ? '+' : ''}${formatKg(Math.round(change * 10) / 10)})`}
        </span>
      </figcaption>
    </figure>
  )
}

/** Mini gráfica para listas; con menos de 2 puntos no dibuja nada. */
export function Sparkline({ values, className = '' }: { values: number[]; className?: string }) {
  if (values.length < 2) return null
  const W = 72
  const H = 24
  const pts = values.map((y, i) => ({ x: i, y, label: '' }))
  const { sx, sy, d } = scale(pts, W, H, 3)
  const up = values[values.length - 1] > values[0]
  const color = up ? 'var(--color-done)' : 'var(--color-faint, #98a2b3)'
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`h-6 w-[72px] shrink-0 ${className}`} aria-hidden>
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={sx(values.length - 1)} cy={sy(values[values.length - 1])} r={2.5} fill={color} />
    </svg>
  )
}
