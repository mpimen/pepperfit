import { useEffect, useState } from 'react'
import { formatClock } from '../lib/format'

const KEY = 'pepperfit.rest'

export interface RestState {
  endsAt: number
  total: number
}

export function loadRest(): RestState | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestState | null
    return r && r.endsAt > Date.now() ? r : null
  } catch {
    return null
  }
}

export function saveRest(r: RestState | null) {
  if (r) localStorage.setItem(KEY, JSON.stringify(r))
  else localStorage.removeItem(KEY)
}

function beep() {
  try {
    navigator.vibrate?.([200, 100, 200])
    const ctx = new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.value = 0.15
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.35)
  } catch {
    /* sin audio */
  }
}

/** Barra flotante con la cuenta atrás del descanso. */
export function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!rest) return
    const t = setInterval(() => {
      const n = Date.now()
      setNow(n)
      if (n >= rest.endsAt) {
        beep()
        onChange(null)
      }
    }, 250)
    return () => clearInterval(t)
  }, [rest, onChange])

  if (!rest) return null
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000))
  const pct = Math.min(100, (left / rest.total) * 100)
  const adjust = (d: number) => {
    const endsAt = rest.endsAt + d * 1000
    if (endsAt <= Date.now()) onChange(null)
    else onChange({ endsAt, total: Math.max(rest.total + d, 1) })
  }

  return (
    <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card shadow-[0_-8px_24px_rgba(15,23,42,0.08)]">
      <div className="h-1 bg-field">
        <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
      <div className="mx-auto flex max-w-lg items-center gap-2 px-4 py-3">
        <button className="rounded-xl bg-field px-3 py-2 text-sm font-medium" onClick={() => adjust(-15)}>
          −15
        </button>
        <div className="flex-1 text-center">
          <div className="text-xs text-muted">Descanso</div>
          <div className="text-2xl font-bold tabular-nums">{formatClock(left)}</div>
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
