import { useState } from 'react'
import { formatKg, parseNumber } from '../lib/format'
import { platesPerSide } from '../lib/plates'

const BARS = [20, 15] as const

/** Qué discos poner a cada lado de la barra para un peso total. */
export function PlateCalculator({ initialKg }: { initialKg: number | null }) {
  const [text, setText] = useState(initialKg ? formatKg(initialKg) : '')
  const [bar, setBar] = useState<number>(20)
  const total = parseNumber(text)
  const load = total ? platesPerSide(total, bar) : null
  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-3">
        <label className="flex flex-1 items-center gap-2 text-sm text-muted">
          Peso total
          <input
            className="w-24 rounded-md border border-line-strong bg-field px-2 py-2 text-center text-[16px] outline-none focus:border-accent"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            placeholder="kg"
          />
          kg
        </label>
        <div className="flex rounded-lg bg-field p-0.5 text-sm font-semibold" role="group" aria-label="Barra">
          {BARS.map((b) => (
            <button key={b} aria-pressed={bar === b} className={`rounded-md px-3 py-1 ${bar === b ? 'bg-card text-ink shadow-sm' : 'text-muted'}`} onClick={() => setBar(b)}>
              Barra {b}
            </button>
          ))}
        </div>
      </div>

      {load === null ? (
        <p className="py-4 text-center text-sm text-faint">Escribe el peso total que quieres montar.</p>
      ) : total! <= bar ? (
        <p className="py-4 text-center text-sm text-muted">Solo la barra ({bar} kg).</p>
      ) : (
        <div>
          <p className="text-sm text-muted">A cada lado:</p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Discos por lado">
            {load.perSide.map((p, i) => (
              <li key={i} className="flex h-12 min-w-12 items-center justify-center rounded-full bg-ink px-3 text-sm font-bold tabular-nums text-white">
                {formatKg(p)}
              </li>
            ))}
          </ul>
          {load.missingKg > 0 && <p className="mt-3 text-sm text-amber-700">Con estos discos faltan {formatKg(load.missingKg)} kg para llegar al peso exacto.</p>}
        </div>
      )}
    </div>
  )
}
