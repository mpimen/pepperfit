import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { GOALS, repRange } from '../coach/goals'
import { TRACKED_MUSCLES, type TrackedMuscle } from '../coach/muscles'
import { computeProgression, KIND_LABEL, progressionHistory, type ProgressionResult } from '../coach/progression'
import { nextSteps, type NextStep, type ProgressEntry } from '../coach/summary'
import { ADVICE, effectivePlan, formatSets, loggedMuscleSets, rateRoutine, rateWeek, VOLUME_WHY, type MuscleSets, type WeekMuscle, type WeekRating } from '../coach/rating'
import { weekStart, weeklyStreak } from '../lib/calendar'
import { FindingList, MuscleBars, VerdictChip, VerdictRing } from '../components/coach'
import { KIND_STYLE } from '../components/CoachPill'
import { BodyMap, LEVEL_FILL, muscleFill } from '../components/BodyMap'
import { Sparkline } from '../components/LineChart'
import { Button, Card, Empty, Header, Sheet, Spinner } from '../components/ui'
import { useExerciseMap, useFinishedWorkouts, useRoutines, useSettings } from '../db/hooks'
import { incrementFor, setSetting } from '../db/repo'
import type { Exercise, ProgressionKind, Routine, Settings, Workout } from '../db/types'
import { formatKg } from '../lib/format'
import { occurrenceOf, sameVariant, variantName, type Variant } from '../lib/variant'
import { sessionPoints, workoutSetCount } from '../lib/stats'

type Tab = 'resumen' | 'ejercicios' | 'plan'
const TABS: [Tab, string][] = [
  ['resumen', 'Resumen'],
  ['ejercicios', 'Ejercicios'],
  ['plan', 'Plan'],
]

export default function Coach() {
  const routines = useRoutines()
  const exMap = useExerciseMap()
  const settings = useSettings()
  const finished = useFinishedWorkouts()
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.some(([k]) => k === params.get('tab')) ? (params.get('tab') as Tab) : 'resumen'
  const setTab = (t: Tab) => setParams(t === 'resumen' ? {} : { tab: t }, { replace: true })

  const entries = useMemo(
    () => (routines && exMap && settings && finished ? progressEntries({ routines, exMap, settings, finished }) : []),
    [routines, exMap, settings, finished],
  )
  const week = useMemo(
    () => (routines && exMap && settings ? rateWeek(settings.weekPlan, routines, exMap, settings.goal) : null),
    [routines, exMap, settings],
  )

  const [now] = useState(() => Date.now())
  const thisWeek = weekStart(now)
  const lastWeekStart = weekStart(thisWeek - 1)
  const done = useMemo(() => (finished && exMap ? loggedMuscleSets(finished, exMap, thisWeek, Infinity) : null), [finished, exMap, thisWeek])
  const lastWeek = useMemo(() => (finished && exMap ? loggedMuscleSets(finished, exMap, lastWeekStart, thisWeek) : null), [finished, exMap, lastWeekStart, thisWeek])

  if (!routines || !exMap || !settings || !finished || !week || !done || !lastWeek) return <Spinner />
  const ctx: Ctx = { routines, exMap, settings, finished, entries, week, setTab, done, lastWeek, thisWeek }

  return (
    <>
      <Header title="Entrenador" />
      <div className="sticky top-[calc(3.25rem+env(safe-area-inset-top))] z-10 bg-bg/90 px-4 pb-2 pt-3 backdrop-blur-md">
        <div className="grid grid-cols-3 rounded-xl bg-field p-1 text-sm font-semibold" role="tablist">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              className={`rounded-lg py-1.5 transition ${tab === k ? 'bg-card text-ink shadow-sm' : 'text-muted'}`}
              onClick={() => setTab(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          Objetivo: <b className="text-ink-2">{GOALS[settings.goal].label}</b> ·{' '}
          <Link to="/settings" className="text-accent">
            cambiar
          </Link>
        </p>
      </div>
      {routines.length === 0 ? (
        <Empty>Crea una rutina para que el entrenador pueda analizarla.</Empty>
      ) : tab === 'resumen' ? (
        <SummaryTab {...ctx} />
      ) : tab === 'ejercicios' ? (
        <ExercisesTab {...ctx} />
      ) : (
        <>
          <WeekTab {...ctx} />
          <RoutinesTab {...ctx} />
        </>
      )}
    </>
  )
}

interface Ctx {
  routines: Routine[]
  exMap: Map<string, Exercise>
  settings: Settings
  finished: Workout[]
  entries: Entry[]
  week: WeekRating
  setTab: (t: Tab) => void
  /** series hechas por músculo esta semana (desde el lunes) y la anterior */
  done: MuscleSets
  lastWeek: MuscleSets
  /** lunes de esta semana */
  thisWeek: number
}

/** Un ejercicio (con agarre) de una rutina y lo que toca en la próxima sesión. */
interface Entry extends ProgressEntry {
  key: string
  variant: Variant
  p: ProgressionResult
}

function progressEntries({ routines, exMap, settings, finished }: Pick<Ctx, 'routines' | 'exMap' | 'settings' | 'finished'>): Entry[] {
  const out: Entry[] = []
  for (const r of routines) {
    r.exercises.forEach((re, i) => {
      const ex = exMap.get(re.exerciseId)
      const history = progressionHistory(finished, re, r.id, occurrenceOf(r.exercises, i))
      const p = computeProgression({ ...history, repRange: repRange(settings.goal, re.repsMin, re.repsMax), incrementKg: incrementFor(ex, re.exerciseId, re) })
      out.push({
        key: `${r.id}-${re.id}`,
        variant: { exerciseId: re.exerciseId, grip: re.grip ?? null },
        name: variantName(ex?.name ?? 'Ejercicio', re.grip),
        routine: r.name || 'Sin nombre',
        kind: p.kind,
        message: p.message,
        p,
      })
    })
  }
  return out
}

const TONE_DOT: Record<NextStep['tone'], string> = { good: 'bg-done', warn: 'bg-amber-400', bad: 'bg-red-500' }

function SummaryTab({ entries, week, settings, finished, setTab, done, lastWeek, thisWeek, routines }: Ctx) {
  const steps = nextSteps(entries, week, 3, lastWeek)
  const [selected, setSelected] = useState<TrackedMuscle | null>(null)
  const sex = settings.sex ?? 'hombre'
  const sel = selected ? week.muscles.find((m) => m.muscle === selected) : undefined
  const weekWorkouts = finished.filter((w) => w.startedAt >= thisWeek)
  const streak = weeklyStreak(finished.map((w) => w.startedAt), week.sessions, Date.now())
  const doneSets = weekWorkouts.reduce((n, w) => n + workoutSetCount(w), 0)
  const plannedSets = effectivePlan(settings.weekPlan, routines).reduce(
    (n, p) => n + p.timesPerWeek * (routines.find((r) => r.id === p.routineId)?.exercises.reduce((k, e) => k + e.sets, 0) ?? 0),
    0,
  )
  return (
    <div className="space-y-4 px-4 pb-6 pt-1">
      <Card className="p-4">
        <h2 className="text-lg font-bold tracking-tight">Próximos pasos</h2>
        {steps.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nada urgente: sigue sumando repeticiones y apunta tus entrenos.</p>
        ) : (
          <ol className="mt-3 space-y-1">
            {steps.map((st, i) => (
              <li key={i}>
                <button className="flex w-full items-start gap-3 rounded-xl p-2 text-left active:bg-field" onClick={() => setTab(st.tab)}>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${TONE_DOT[st.tone]}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{st.title}</span>
                    <span className="block text-sm text-muted">{st.detail}</span>
                  </span>
                  <span className="text-faint" aria-hidden>
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-3 text-center">
          <div className="text-xs text-muted">Esta semana</div>
          <div className="text-xl font-bold tabular-nums">
            {weekWorkouts.length}
            <span className="text-sm text-faint">/{week.sessions}</span>
          </div>
          <div className="text-xs text-faint">
            entrenos · {doneSets} de {plannedSets} series
          </div>
          {streak > 0 && <div className="mt-1 text-xs font-semibold text-amber-700">🔥 {streak} {streak === 1 ? 'semana' : 'semanas'} seguidas</div>}
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-field" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, plannedSets ? (doneSets / plannedSets) * 100 : 0)}%` }} />
          </div>
        </Card>
        <button className="block text-left" onClick={() => setTab('plan')}>
          <Card className="h-full p-3 text-center active:bg-field">
            <div className="text-xs text-muted">Tu plan</div>
            <div className="text-xl font-bold tabular-nums">
              {week.verdict.met}
              <span className="text-sm text-faint">/{week.verdict.total}</span>
            </div>
            <div className="text-xs text-faint">criterios · {week.sessions} sesiones/sem</div>
          </Card>
        </button>
      </div>

      <Card className="p-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Tu plan por músculo</h2>
            <p className="text-xs text-muted">Color según las series semanales que planificas. Toca uno para ver lo hecho.</p>
          </div>
          <div className="flex shrink-0 rounded-lg bg-field p-0.5 text-xs font-semibold" role="group" aria-label="Figura">
            {(['hombre', 'mujer'] as const).map((x) => (
              <button
                key={x}
                aria-pressed={sex === x}
                className={`rounded-md px-2 py-1 ${sex === x ? 'bg-card text-ink shadow-sm' : 'text-muted'}`}
                onClick={() => void setSetting('sex', x)}
              >
                {x === 'hombre' ? 'Hombre' : 'Mujer'}
              </button>
            ))}
          </div>
        </div>
        <BodyMap muscles={week.muscles} sex={sex} selected={selected} onSelect={(m) => setSelected(selected === m ? null : m)} />
        <Legend />
        <div className="mt-3 min-h-[5.5rem] rounded-xl bg-field p-3" aria-live="polite">
          {sel ? <MuscleDetail m={sel} range={week.range} done={done[sel.muscle]} /> : <p className="py-4 text-center text-sm text-faint">Toca un músculo para ver su valoración.</p>}
        </div>
      </Card>
    </div>
  )
}

const LEVEL_TEXT: Record<WeekMuscle['level'], string> = { good: 'En rango', warn: 'Bajo', bad: 'Muy bajo', info: 'Opcional' }

function Legend() {
  const items: [string, string][] = [
    [LEVEL_FILL.good, 'En rango'],
    [LEVEL_FILL.warn, 'Bajo'],
    [LEVEL_FILL.bad, 'Muy bajo'],
    [LEVEL_FILL.info, 'Opcional'],
    [LEVEL_FILL.none, 'Sin trabajo'],
  ]
  return (
    <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} aria-hidden />
          {l}
        </li>
      ))}
    </ul>
  )
}

function MuscleDetail({ m, range, done }: { m: WeekMuscle; range: [number, number]; done: number }) {
  const [why, setWhy] = useState(false)
  const major = m.level !== 'info'
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">{m.muscle}</h3>
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: muscleFill(m) }}>
          {m.sets === 0 && !major ? 'Sin trabajo' : LEVEL_TEXT[m.level]}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink-2">
        <b className="tabular-nums">{formatSets(m.sets)}</b> series/semana{major && ` · objetivo ${range[0]}–${range[1]}`}
        {m.frequency > 0 && ` · ${m.frequency}×/semana`}
      </p>
      <p className="mt-1 text-sm text-ink-2">
        Esta semana llevas <b className="tabular-nums">{formatSets(done)}</b>
        {m.sets > 0 ? ` de ${formatSets(m.sets)} planificadas` : ''}.
      </p>
      {m.sets > 0 && m.regions.length > 0 && (
        <p className="mt-1 text-xs text-muted">{m.regions.map((r) => `${r.region} ${formatSets(r.sets)}`).join(' · ')}</p>
      )}
      {major && m.level !== 'good' && ADVICE[m.muscle] && <p className="mt-1 text-sm text-muted">{ADVICE[m.muscle]}</p>}
      {major ? (
        <>
          <button className="mt-1 text-xs font-semibold text-accent" aria-expanded={why} onClick={() => setWhy(!why)}>
            {why ? 'Ocultar' : '¿En qué se basa?'}
          </button>
          {why && (
            <p className="mt-1 text-xs text-muted">
              {VOLUME_WHY} Los ejercicios secundarios cuentan media serie y el calentamiento no cuenta.
            </p>
          )}
        </>
      ) : (
        <p className="mt-1 text-xs text-faint">Músculo opcional: no cuenta en los criterios.</p>
      )}
    </div>
  )
}

function WeekTab({ routines, settings, week, done }: Ctx) {
  const plan = effectivePlan(settings.weekPlan, routines)
  const times = (id: string) => (settings.weekPlan.length ? (settings.weekPlan.find((p) => p.routineId === id)?.timesPerWeek ?? 0) : (plan.find((p) => p.routineId === id)?.timesPerWeek ?? 0))
  const setTimes = (id: string, n: number) => {
    const next = routines.map((r) => ({ routineId: r.id, timesPerWeek: r.id === id ? n : times(r.id) }))
    void setSetting('weekPlan', next)
  }
  return (
    <div className="space-y-4 px-4 pt-1">
      <Card className="flex items-center gap-4 p-4">
        {week.verdict.total > 0 && <VerdictRing verdict={week.verdict} />}
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight">Tu semana</h2>
          <p className="text-sm text-muted">
            {week.sessions} {week.sessions === 1 ? 'sesión' : 'sesiones'}
            {week.verdict.total > 0 ? ` · ${week.verdict.met} de ${week.verdict.total} criterios cumplidos (series semanales por músculo)` : ' · marca abajo cuántas veces haces cada rutina'}
          </p>
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="font-bold">Series semanales por músculo</h3>
        <p className="mb-3 text-xs text-muted">Gris: planificadas en tus rutinas. Rojo: hechas esta semana. El calentamiento no cuenta.</p>
        <MuscleBars muscles={week.muscles} range={week.range} done={done} />
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-bold">Criterios</h3>
        <FindingList findings={week.findings} />
      </Card>

      <Card className="p-4">
        <h3 className="font-bold">Tu plan semanal</h3>
        <p className="mb-3 text-sm text-muted">¿Cuántas veces haces cada rutina por semana?</p>
        <ul className="divide-y divide-line">
          {routines.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate font-medium">{r.name || 'Sin nombre'}</span>
              <Stepper value={times(r.id)} onChange={(n) => setTimes(r.id, n)} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function RoutinesTab({ routines, exMap, settings }: Ctx) {
  const [open, setOpen] = useState<Routine | null>(null)
  const navigate = useNavigate()
  const rated = routines.map((r) => ({ r, rating: rateRoutine(r, exMap, settings.goal) }))
  const detail = open ? rated.find((x) => x.r.id === open.id) : undefined
  return (
    <div className="space-y-3 px-4 pb-4 pt-4">
      <h2 className="px-1 text-lg font-bold tracking-tight">Tus rutinas</h2>
      {rated.map(({ r, rating }) => {
        const top = rating.findings.find((f) => f.level === 'bad') ?? rating.findings.find((f) => f.level === 'warn')
        return (
          <button key={r.id} className="block w-full text-left" onClick={() => setOpen(r)}>
            <Card className="p-4 active:bg-field">
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-[17px] font-bold tracking-tight">{r.name || 'Sin nombre'}</h3>
                <VerdictChip verdict={rating.verdict} />
              </div>
              <p className="mt-1 text-sm text-muted">
                {rating.totalSets} series · ~{rating.minutes} min
              </p>
              {top && <p className="mt-2 text-sm text-ink-2">→ {top.title}</p>}
            </Card>
          </button>
        )
      })}

      <Sheet open={!!detail} onClose={() => setOpen(null)} title={detail?.r.name} full>
        {detail && (
          <div className="space-y-5 overflow-y-auto p-4">
            <div className="flex items-center gap-4">
              <VerdictRing verdict={detail.rating.verdict} />
              <p className="text-sm text-muted">
                {detail.rating.totalSets} series · ~{detail.rating.minutes} min estimados (series + descansos).
              </p>
            </div>
            <section>
              <h3 className="mb-3 font-bold">Series por músculo en esta sesión</h3>
              <MuscleBars muscles={toBars(detail.rating.muscles)} unit="series" />
            </section>
            <section>
              <h3 className="mb-3 font-bold">Criterios</h3>
              <FindingList findings={detail.rating.findings} />
            </section>
            <Button className="w-full" variant="secondary" onClick={() => navigate(`/routines/${detail.r.id}`)}>
              Editar rutina
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  )
}

/** Del más urgente al menos: el estado de un ejercicio que está en varias rutinas es el más urgente. */
const KIND_ORDER: ProgressionKind[] = ['deload', 'increase', 'bodyweight', 'stalled', 'hold', 'reps', 'new']
const FILTERS: { key: string; label: string; kinds: ProgressionKind[] }[] = [
  { key: 'all', label: 'Todos', kinds: KIND_ORDER },
  { key: 'up', label: 'Subir', kinds: ['increase', 'bodyweight'] },
  { key: 'reps', label: 'Progresando', kinds: ['reps'] },
  { key: 'fix', label: 'A revisar', kinds: ['deload', 'hold', 'stalled'] },
  { key: 'new', label: 'Sin datos', kinds: ['new'] },
]

function ExercisesTab({ entries, finished, settings, exMap }: Ctx) {
  const [filter, setFilter] = useState('all')
  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>()
    for (const e of entries) {
      const k = `${e.variant.exerciseId}|${e.variant.grip ?? ''}`
      map.set(k, [...(map.get(k) ?? []), e])
    }
    return [...map.entries()]
      .map(([key, list]) => {
        const sorted = [...list].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
        const ex = exMap.get(list[0].variant.exerciseId)
        const bw = ex?.equipment === 'Peso corporal' ? (settings.bodyWeightKg ?? 0) : 0
        const pts = sessionPoints(finished, (x) => sameVariant(x, list[0].variant), bw).slice(-10)
        const first = pts[0]?.e1rm
        const last = pts[pts.length - 1]?.e1rm
        return { key, entries: sorted, kind: sorted[0].kind, values: pts.map((p) => p.e1rm), last, change: first && last && pts.length > 1 ? ((last - first) / first) * 100 : null }
      })
      .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
  }, [entries, finished, exMap, settings.bodyWeightKg])

  const kinds = FILTERS.find((f) => f.key === filter)!.kinds
  const shown = groups.filter((g) => kinds.includes(g.kind))

  return (
    <div className="space-y-3 px-4 pb-6 pt-1">
      <details className="group rounded-2xl bg-card p-4 text-sm text-muted shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-line/60">
        <summary className="cursor-pointer list-none font-semibold text-ink">
          ¿Cómo funciona la progresión? <span className="text-faint group-open:hidden">▾</span>
          <span className="hidden text-faint group-open:inline">▴</span>
        </summary>
        <p className="mt-2">
          <b className="text-ink">Doble progresión:</b> mantén el peso y suma repeticiones hasta llegar al tope del rango en todas las series; entonces sube peso y las
          repeticiones bajan un poco. Si anotas las reps en reserva y todas las series fueron fáciles (3+), te propone subir antes; si no llegas al mínimo, a consolidar o
          volver al peso anterior.
        </p>
        <p className="mt-2">Cada rutina y cada agarre progresan por separado, porque el orden y la fatiga cambian. Durante el entreno verás el objetivo de cada serie en gris.</p>
      </details>
      {!settings.progressionHints && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Los objetivos en el entreno están desactivados.{' '}
          <Link className="font-semibold underline" to="/settings">
            Activar
          </Link>
        </p>
      )}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar">
        {FILTERS.map((f) => {
          const n = groups.filter((g) => f.kinds.includes(g.kind)).length
          if (f.key !== 'all' && n === 0) return null
          return (
            <button
              key={f.key}
              aria-pressed={filter === f.key}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${filter === f.key ? 'bg-ink text-white' : 'bg-card text-ink-2 ring-1 ring-line'}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className="opacity-60">{n}</span>
            </button>
          )
        })}
      </div>

      {shown.map((g) => (
        <Card key={g.key} className="p-4">
          <Link to={`/exercises/${g.entries[0].variant.exerciseId}`} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-bold">{g.entries[0].name}</h3>
              {g.last != null && g.last > 0 ? (
                <p className="text-xs text-muted">
                  1RM estimado <b className="text-ink-2">{formatKg(Math.round(g.last * 2) / 2)} kg</b>
                  {g.change != null && Math.abs(g.change) >= 0.5 && (
                    <span className={g.change > 0 ? 'text-emerald-700' : 'text-red-700'}>
                      {' '}
                      {g.change > 0 ? '▲' : '▼'} {Math.abs(g.change).toFixed(1).replace('.', ',')} %
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-xs text-faint">Sin sesiones todavía</p>
              )}
            </div>
            <Sparkline values={g.values} />
          </Link>
          <ul className="mt-3 space-y-2 border-t border-line pt-3">
            {g.entries.map((e) => (
              <li key={e.key} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${KIND_STYLE[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
                  <span className="truncate text-xs text-faint">{e.routine}</span>
                </div>
                <p className="mt-0.5 text-ink-2">{e.message}</p>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

function toBars(m: Record<TrackedMuscle, number>): WeekMuscle[] {
  return TRACKED_MUSCLES.filter((k) => m[k] > 0)
    .map((muscle) => ({ muscle, sets: m[muscle], frequency: 0, status: 'ok' as const, level: 'info' as const, regions: [] }))
    .sort((a, b) => b.sets - a.sets)
}

function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const btn = 'flex h-8 w-8 items-center justify-center rounded-lg bg-field text-lg font-semibold active:bg-line disabled:opacity-40'
  return (
    <div className="flex items-center gap-2">
      <button className={btn} disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label="Menos">
        −
      </button>
      <span className="w-12 text-center text-sm font-semibold tabular-nums">{value}×/sem</span>
      <button className={btn} disabled={value >= 7} onClick={() => onChange(value + 1)} aria-label="Más">
        +
      </button>
    </div>
  )
}
