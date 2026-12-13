import type { ReactNode } from 'react'
import { formatShortDate } from '../lib/format'

export interface WeekBar {
  /** lunes de la semana */
  from: number
  /** trozos apilados de abajo a arriba */
  parts: { value: number; color: string }[]
  /** total (puede incluir trabajo sin parte asignada) */
  total: number
}

/** Barras semanales apiladas en SVG (sin dependencias), con la franja del rango objetivo. */
export function WeekBars({ bars, range, legend, highlight }: { bars: WeekBar[]; range?: [number, number]; legend?: ReactNode; highlight?: number }) {
  const W = 320
  const H = 150
  const top = 14
  const bottom = 20
  const max = Math.max(range ? range[1] * 1.15 : 0, ...bars.map((b) => b.total), 1)
  const y = (v: number) => H - bottom - (v / max) * (H - top - bottom)
  const slot = W / bars.length
  const bw = Math.min(26, slot * 0.6)
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Series por semana">
        {range && <rect x={0} y={y(range[1])} width={W} height={y(range[0]) - y(range[1])} fill="var(--color-done)" opacity={0.1} />}
        <line x1={0} x2={W} y1={H - bottom} y2={H - bottom} stroke="var(--color-line)" />
        {bars.map((b, i) => {
          const x = i * slot + (slot - bw) / 2
          const current = i === bars.length - 1
          const rated = b.from === highlight
          let acc = 0
          const rest = Math.max(0, b.total - b.parts.reduce((n, p) => n + p.value, 0))
          const stack = [...b.parts, ...(rest > 0.05 ? [{ value: rest, color: 'var(--color-muted)' }] : [])]
          return (
            <g key={b.from} opacity={current ? 1 : 0.85}>
              {stack.map((p, k) => {
                const y0 = y(acc)
                acc += p.value
                return <rect key={k} x={x} y={y(acc)} width={bw} height={Math.max(0, y0 - y(acc))} fill={p.color} rx={k === stack.length - 1 ? 3 : 0} />
              })}
              {rated && <rect x={x - 3} y={top - 4} width={bw + 6} height={H - bottom - top + 6} rx={5} fill="none" stroke="var(--color-ink-2)" strokeDasharray="3 3" opacity={0.6} />}
              {b.total > 0 && (
                <text x={x + bw / 2} y={y(b.total) - 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--color-ink-2)">
                  {String(Math.round(b.total * 10) / 10).replace('.', ',')}
                </text>
              )}
              <text x={x + bw / 2} y={H - 6} textAnchor="middle" fontSize={9} fill={current ? 'var(--color-accent)' : 'var(--color-faint)'} fontWeight={current ? 700 : 400}>
                {current ? 'Esta' : formatShortDate(b.from).replace(/ \d{4}$/, '')}
              </text>
            </g>
          )
        })}
      </svg>
      {legend}
    </div>
  )
}
