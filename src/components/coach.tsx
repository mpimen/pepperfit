import type { Finding } from '../coach/rating'
import { formatSets, scoreLabel } from '../coach/rating'
import type { WeekMuscle } from '../coach/rating'

const TONE = {
  good: { ring: 'stroke-done', text: 'text-emerald-700', bg: 'bg-done-soft' },
  warn: { ring: 'stroke-amber-500', text: 'text-amber-700', bg: 'bg-amber-50' },
  bad: { ring: 'stroke-accent', text: 'text-red-700', bg: 'bg-red-50' },
}

/** Nota 0–100 en anillo, con etiqueta textual (nunca solo color). */
export function ScoreRing({ score, size = 76 }: { score: number; size?: number }) {
  const { label, tone } = scoreLabel(score)
  const r = 15.5
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
          <circle cx="18" cy="18" r={r} fill="none" className="stroke-field" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r={r}
            fill="none"
            className={TONE[tone].ring}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${(score / 100) * c} ${c}`}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums">{score}</div>
      </div>
      <span className={`text-xs font-semibold ${TONE[tone].text}`}>{label}</span>
    </div>
  )
}

export function ScoreChip({ score }: { score: number }) {
  const { tone } = scoreLabel(score)
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${TONE[tone].bg} ${TONE[tone].text}`}>{score}/100</span>
}

const ICON: Record<Finding['level'], string> = { good: '✓', warn: '!', bad: '✕' }
const ICON_CLS: Record<Finding['level'], string> = {
  good: 'bg-done-soft text-emerald-700',
  warn: 'bg-amber-50 text-amber-700',
  bad: 'bg-red-50 text-red-700',
}

export function FindingList({ findings }: { findings: Finding[] }) {
  const order = { bad: 0, warn: 1, good: 2 }
  const sorted = [...findings].sort((a, b) => order[a.level] - order[b.level])
  return (
    <ul className="space-y-3">
      {sorted.map((f, i) => (
        <li key={i} className="flex gap-3">
          <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ICON_CLS[f.level]}`}>{ICON[f.level]}</span>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold leading-snug">{f.title}</div>
            {f.detail && <div className="mt-0.5 text-sm text-muted">{f.detail}</div>}
          </div>
        </li>
      ))}
    </ul>
  )
}

const STATUS = {
  none: { label: 'Nada', cls: 'text-faint' },
  low: { label: 'Bajo', cls: 'text-amber-700' },
  ok: { label: 'En rango', cls: 'text-emerald-700' },
  high: { label: 'Alto', cls: 'text-red-700' },
}

/**
 * Barras horizontales de series por músculo con la franja objetivo sombreada.
 * Una sola serie → sin leyenda; el estado va en texto además del color.
 */
export function MuscleBars({ muscles, range, unit = 'series/sem' }: { muscles: WeekMuscle[]; range?: [number, number]; unit?: string }) {
  const max = Math.max(range ? range[1] * 1.3 : 0, ...muscles.map((m) => m.sets), 1)
  const pct = (n: number) => `${(n / max) * 100}%`
  return (
    <div>
      <div className="space-y-2.5">
        {muscles.map((m) => (
          <div
            key={m.muscle}
            className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2"
            title={`${m.muscle}: ${formatSets(m.sets)} ${unit}${m.frequency ? ` · ${m.frequency}×/semana` : ''}`}
          >
            <span className="truncate text-sm font-medium text-ink-2">{m.muscle}</span>
            <div className="relative h-3.5 rounded-full bg-field">
              {range && <div className="absolute inset-y-0 rounded-sm bg-done/15" style={{ left: pct(range[0]), width: pct(range[1] - range[0]) }} />}
              <div className="absolute inset-y-0 left-0 rounded-full bg-slate-600" style={{ width: m.sets ? `max(4px, ${pct(m.sets)})` : 0 }} />
            </div>
            <span className="text-right text-sm font-semibold tabular-nums">
              {formatSets(m.sets)}
              {range && <span className={`block text-[10px] font-medium ${STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>}
            </span>
          </div>
        ))}
      </div>
      {range && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span className="inline-block h-2.5 w-5 rounded-sm bg-done/15 ring-1 ring-done/30" />
          Rango objetivo: {range[0]}–{range[1]} {unit}. Los secundarios cuentan media serie.
        </p>
      )}
    </div>
  )
}
