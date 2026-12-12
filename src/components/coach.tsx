import { useState } from 'react'
import type { Finding, Verdict } from '../coach/rating'
import { formatSets, verdictTone } from '../coach/rating'
import type { RegionSets, WeekMuscle } from '../coach/rating'

const TONE = {
  good: { ring: 'stroke-done', text: 'text-good', bg: 'bg-done-soft' },
  warn: { ring: 'stroke-warn-fill', text: 'text-warn', bg: 'bg-warn-soft' },
  bad: { ring: 'stroke-accent', text: 'text-bad', bg: 'bg-bad-soft' },
}

/** "N de M criterios cumplidos" en anillo: el número se explica en la lista de criterios de debajo. */
export function VerdictRing({ verdict, size = 76 }: { verdict: Verdict; size?: number }) {
  const tone = verdictTone(verdict)
  const r = 15.5
  const c = 2 * Math.PI * r
  const frac = verdict.total ? verdict.met / verdict.total : 0
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="18" cy="18" r={r} fill="none" className="stroke-field" strokeWidth="3" />
          <circle cx="18" cy="18" r={r} fill="none" className={TONE[tone].ring} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${frac * c} ${c}`} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums">
          {verdict.met}
          <span className="text-sm font-semibold text-faint">/{verdict.total}</span>
        </div>
      </div>
      <span className={`text-xs font-semibold ${TONE[tone].text}`}>criterios</span>
    </div>
  )
}

export function VerdictChip({ verdict }: { verdict: Verdict }) {
  if (verdict.total === 0) return null
  const tone = verdictTone(verdict)
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${TONE[tone].bg} ${TONE[tone].text}`}>
      {verdict.met}/{verdict.total}
    </span>
  )
}

const ICON: Record<Finding['level'], string> = { good: '✓', warn: '!', bad: '✕', info: 'i' }
const ICON_CLS: Record<Finding['level'], string> = {
  good: 'bg-done-soft text-good',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  info: 'bg-field text-muted',
}
const ORDER: Record<Finding['level'], number> = { bad: 0, warn: 1, good: 2, info: 3 }

function FindingItem({ f }: { f: Finding }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="flex gap-3">
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ICON_CLS[f.level]}`} aria-hidden>
        {ICON[f.level]}
      </span>
      <div className="min-w-0">
        <div className="text-[15px] font-semibold leading-snug">{f.title}</div>
        {f.detail && <div className="mt-0.5 text-sm text-muted">{f.detail}</div>}
        {f.why && (
          <>
            <button className="mt-0.5 text-xs font-semibold text-accent" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? 'Ocultar' : '¿En qué se basa?'}
            </button>
            {open && <div className="mt-1 text-xs text-muted">{f.why}</div>}
          </>
        )}
      </div>
    </li>
  )
}

/** Criterios (cuentan) primero y, aparte, las notas orientativas (no cuentan). */
export function FindingList({ findings }: { findings: Finding[] }) {
  const counted = findings.filter((f) => f.level !== 'info').sort((a, b) => ORDER[a.level] - ORDER[b.level])
  const pending = counted.filter((f) => f.level !== 'good')
  const met = counted.filter((f) => f.level === 'good')
  const info = findings.filter((f) => f.level === 'info')
  const [showMet, setShowMet] = useState(pending.length === 0)
  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <ul className="space-y-3">
          {pending.map((f, i) => (
            <FindingItem key={i} f={f} />
          ))}
        </ul>
      )}
      {met.length > 0 && (
        <div>
          <button className="text-sm font-semibold text-good" aria-expanded={showMet} onClick={() => setShowMet(!showMet)}>
            ✓ {met.length} {met.length === 1 ? 'cumplido' : 'cumplidos'} {showMet ? '▴' : '▾'}
          </button>
          {showMet && (
            <ul className="mt-3 space-y-3">
              {met.map((f, i) => (
                <FindingItem key={i} f={f} />
              ))}
            </ul>
          )}
        </div>
      )}
      {info.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-faint">Orientativo (no puntúa)</h4>
          <ul className="space-y-3">
            {info.map((f, i) => (
              <FindingItem key={i} f={f} />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const STATUS = {
  none: { label: 'Nada', cls: 'text-faint' },
  low: { label: 'Bajo', cls: 'text-warn' },
  ok: { label: 'En rango', cls: 'text-good' },
  high: { label: 'Alto', cls: 'text-bad' },
}

/** Etiqueta de la barra: en los músculos principales, la misma valoración que el criterio y el cuerpo. */
function barStatus(m: WeekMuscle) {
  if (m.level === 'bad') return { label: m.sets === 0 ? 'Nada' : 'Muy bajo', cls: 'text-bad' }
  return STATUS[m.status]
}

/**
 * Barras horizontales de series por músculo con la franja objetivo sombreada.
 * Una sola serie → sin leyenda; el estado va en texto además del color.
 */
export function MuscleBars({
  muscles,
  range,
  unit = 'series/sem',
  done,
  doneRegions,
  onSelect,
}: {
  muscles: WeekMuscle[]
  range?: [number, number]
  unit?: string
  /** series hechas esta semana: se dibujan debajo de lo planificado */
  done?: Partial<Record<WeekMuscle['muscle'], number>>
  /** series hechas esta semana por parte del músculo (según ejercicio y agarre) */
  doneRegions?: RegionSets
  /** al tocar un músculo (p. ej. para ver su gráfica) */
  onSelect?: (m: WeekMuscle['muscle']) => void
}) {
  const max = Math.max(range ? range[1] * 1.3 : 0, ...muscles.map((m) => Math.max(m.sets, done?.[m.muscle] ?? 0)), 1)
  const pct = (n: number) => `${(n / max) * 100}%`
  return (
    <div>
      <div className="space-y-2.5">
        {muscles.map((m) => (
          <div
            key={m.muscle}
            className={`grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2 ${onSelect ? 'cursor-pointer rounded-lg active:bg-field' : ''}`}
            onClick={onSelect && (() => onSelect(m.muscle))}
            role={onSelect ? 'button' : undefined}
            title={`${m.muscle}: ${formatSets(m.sets)} ${unit}${m.frequency ? ` · ${m.frequency}×/semana` : ''}`}
          >
            <span className="truncate text-sm font-medium text-ink-2">
              {m.muscle}
              {onSelect && <span className="ml-1 text-faint">›</span>}
            </span>
            <div className="relative h-3.5 rounded-full bg-field">
              {range && <div className="absolute inset-y-0 rounded-sm bg-done/15" style={{ left: pct(range[0]), width: pct(range[1] - range[0]) }} />}
              <div className="absolute inset-y-0 left-0 rounded-full bg-muted" style={{ width: m.sets ? `max(4px, ${pct(m.sets)})` : 0 }} />
              {done && (
                <div
                  className="absolute -bottom-1.5 left-0 h-1 rounded-full bg-accent"
                  style={{ width: done[m.muscle] ? `max(3px, ${pct(done[m.muscle]!)})` : 0 }}
                  aria-label={`hecho esta semana: ${formatSets(done[m.muscle] ?? 0)}`}
                />
              )}
            </div>
            <span className="text-right text-sm font-semibold tabular-nums">
              {formatSets(m.sets)}
              {range && <span className={`block text-[10px] font-medium ${barStatus(m).cls}`}>{barStatus(m).label}</span>}
            </span>
            {m.sets > 0 && m.regions.length > 0 && (
              <p className="col-start-2 col-end-4 -mt-1.5 text-[11px] leading-snug text-faint">
                {m.regions
                  .map((r) => `${r.region.replace(/^(Pecho|Deltoide|Tríceps|Bíceps|Glúteo) /, '')} ${doneRegions ? `${formatSets(doneRegions[r.region] ?? 0)}/` : ''}${formatSets(r.sets)}`)
                  .join(' · ')}
              </p>
            )}
          </div>
        ))}
      </div>
      {range && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span className="inline-block h-2.5 w-5 rounded-sm bg-done/15 ring-1 ring-done/30" />
          Rango objetivo: {range[0]}–{range[1]} {unit}. Los secundarios cuentan media serie.
        </p>
      )}
      {done && (
        <p className="mt-1.5 flex items-center gap-2 text-xs text-muted">
          <span className="inline-block h-1 w-5 rounded-full bg-accent" />
          Hecho esta semana (desde el lunes).{doneRegions && ' En las partes: hecho/planificado.'}{onSelect && ' Toca un músculo para ver sus semanas.'}
        </p>
      )}
    </div>
  )
}
