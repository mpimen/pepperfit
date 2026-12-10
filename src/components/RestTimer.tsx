import { useEffect, useRef, useState } from 'react'
import { playAlert } from '../lib/alert'
import { formatClock } from '../lib/format'
import { restStatus, shouldAlert, type RestState } from '../lib/rest'

/** Barra flotante del descanso: cuenta atrás y, al acabar, "terminado" con el tiempo que te has pasado. */
export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const [now, setNow] = useState(Date.now())
  const alertedFor = useRef<number | null>(null)

  useEffect(() => {
    if (!rest) return
    const tick = () => {
      const n = Date.now()
      setNow(n)
      if (shouldAlert(rest, n, alertedFor.current)) {
        alertedFor.current = rest.endsAt
        playAlert()
      }
    }
    tick()
    const t = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [rest])

  if (!rest) return null
  const status = restStatus(rest, now)
  const adjust = (d: number) => {
    const endsAt = rest.endsAt + d * 1000
    if (endsAt <= Date.now()) onChange(null)
    else onChange({ endsAt, total: Math.max(rest.total + d, 1) })
  }

  if (status.phase === 'done') {
    return (
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-done/30 bg-done-soft shadow-[0_-8px_24px_rgba(15,23,42,0.08)]">
        <div className="h-1 bg-done" />
        <div className="mx-auto flex max-w-lg items-center gap-2 px-4 py-3">
          <div className="flex-1">
            <div className="text-xs font-semibold text-emerald-700">¡Descanso terminado!</div>
            <div className="text-2xl font-bold tabular-nums text-emerald-700">+{formatClock(status.overSec)}</div>
          </div>
          <button className="rounded-xl bg-done px-4 py-2 text-sm font-semibold text-white" onClick={() => onChange(null)}>
            Cerrar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card shadow-[0_-8px_24px_rgba(15,23,42,0.08)]">
      <div className="h-1 bg-field">
        <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${status.pct}%` }} />
      </div>
      <div className="mx-auto flex max-w-lg items-center gap-2 px-4 py-3">
        <button className="rounded-xl bg-field px-3 py-2 text-sm font-medium" onClick={() => adjust(-15)}>
          −15
        </button>
        <div className="flex-1 text-center">
          <div className="text-xs text-muted">Descanso</div>
          <div className="text-2xl font-bold tabular-nums">{formatClock(status.leftSec)}</div>
        </div>
        <button className="rounded-xl bg-field px-3 py-2 text-sm font-medium" onClick={() => adjust(15)}>
          +15
        </button>
        <button className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white" onClick={() => onChange(null)}>
          Saltar
        </button>
      </div>
    </div>
  )
}
