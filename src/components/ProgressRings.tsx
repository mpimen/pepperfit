import type { ReactNode } from 'react'

interface Ring {
  /** 0–1 (se recorta a 1) */
  value: number
  /** variable CSS del color, p. ej. var(--color-accent) */
  color: string
  label: ReactNode
}

/** Anillos concéntricos de progreso (de fuera hacia dentro) con su leyenda. */
export function ProgressRings({ rings, size = 92, children }: { rings: Ring[]; size?: number; children?: ReactNode }) {
  const stroke = 11
  const gap = 3
  const c = size / 2
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" aria-hidden>
        {rings.map((r, i) => {
          const radius = c - stroke / 2 - i * (stroke + gap)
          const len = 2 * Math.PI * radius
          const v = Math.max(0, Math.min(1, r.value))
          return (
            <g key={i} transform={`rotate(-90 ${c} ${c})`}>
              <circle cx={c} cy={c} r={radius} fill="none" stroke={r.color} strokeOpacity={0.18} strokeWidth={stroke} />
              {v > 0 && (
                <circle
                  cx={c}
                  cy={c}
                  r={radius}
                  fill="none"
                  stroke={r.color}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${Math.max(v * len, 0.01)} ${len}`}
                  className="transition-[stroke-dasharray] duration-700"
                />
              )}
            </g>
          )
        })}
      </svg>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        {rings.map((r, i) => (
          <div key={i} className="flex items-baseline gap-2">
            <span className="h-2.5 w-2.5 shrink-0 translate-y-[-1px] rounded-full" style={{ background: r.color }} aria-hidden />
            <span className="min-w-0">{r.label}</span>
          </div>
        ))}
        {children}
      </div>
    </div>
  )
}
