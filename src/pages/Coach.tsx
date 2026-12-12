import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GOALS, repRange } from '../coach/goals'
import { TRACKED_MUSCLES, type TrackedMuscle } from '../coach/muscles'
import { computeProgression, KIND_LABEL, progressionHistory, sessionScore, type ProgressionResult } from '../coach/progression'
import { effectivePlan, rateRoutine, rateWeek, type WeekMuscle } from '../coach/rating'
import { FindingList, MuscleBars, VerdictChip, VerdictRing } from '../components/coach'
import { KIND_STYLE } from '../components/CoachPill'
import { Button, Card, Empty, Header, Sheet, Spinner } from '../components/ui'
import { useExerciseMap, useFinishedWorkouts, useRoutines, useSettings } from '../db/hooks'
import { incrementFor, setSetting } from '../db/repo'
import type { Exercise, ProgressionKind, Routine, Settings, Workout } from '../db/types'
import { formatKg } from '../lib/format'

type Tab = 'progreso' | 'plan'

export default function Coach() {
  const routines = useRoutines()
  const exMap = useExerciseMap()
  const settings = useSettings()
  const finished = useFinishedWorkouts()
  const [tab, setTab] = useState<Tab>('progreso')

  if (!routines || !exMap || !settings || !finished) return <Spinner />
  const ctx: Ctx = { routines, exMap, settings, finished }

  return (
    <>
      <Header title="Entrenador" />
      <div className="sticky top-[calc(3.25rem+env(safe-area-inset-top))] z-10 bg-bg/90 px-4 pb-2 pt-3 backdrop-blur-md">
        <div className="grid grid-cols-2 rounded-xl bg-field p-1 text-sm font-semibold">
          {(
            [
              ['progreso', 'Progreso'],
              ['plan', 'Plan'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} className={`rounded-lg py-1.5 transition ${tab === k ? 'bg-card text-ink shadow-sm' : 'text-muted'}`} onClick={() => setTab(k)}>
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
      ) : tab === 'progreso' ? (
        <ProgressTab {...ctx} />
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
}

function WeekTab({ routines, exMap, settings }: Ctx) {
  const week = rateWeek(settings.weekPlan, routines, exMap, settings.goal)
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
        <p className="mb-3 text-xs text-muted">Series de trabajo planificadas en tus rutinas; el calentamiento no cuenta.</p>
        <MuscleBars muscles={week.muscles} range={week.range} />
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

function ProgressTab({ routines, exMap, settings, finished }: Ctx) {
  const items = useMemo(() => {
    const out: { key: string; name: string; routine: string; p: ProgressionResult; best: number | null; trend: number | null }[] = []
    for (const r of routines) {
      const seen = new Map<string, number>()
      for (const re of r.exercises) {
        const occ = seen.get(re.exerciseId) ?? 0
        seen.set(re.exerciseId, occ + 1)
        const ex = exMap.get(re.exerciseId)
        const history = progressionHistory(finished, re.exerciseId, r.id, occ)
        const sessions = history.reference ? [] : history.sessions
        const p = computeProgression({ ...history, repRange: repRange(settings.goal, re.repsMin, re.repsMax), incrementKg: incrementFor(ex, re.exerciseId, re) })
        const scores = sessions.map(sessionScore)
        const best = scores.length ? scores[0] : null
        const old = scores[Math.min(scores.length - 1, 4)]
        const trend = scores.length >= 2 && old ? ((scores[0] - old) / old) * 100 : null
        out.push({ key: `${r.id}-${re.id}`, name: ex?.name ?? 'Ejercicio', routine: r.name, p, best, trend })
      }
    }
    return out
  }, [routines, exMap, settings.goal, finished])

  const groups: { kinds: ProgressionKind[]; title: string; hint: string }[] = [
    { kinds: ['increase', 'bodyweight'], title: 'Listos para subir', hint: 'Has completado el rango: toca más carga.' },
    { kinds: ['reps'], title: 'Progresando', hint: 'Mismo peso, suma repeticiones.' },
    { kinds: ['hold', 'deload'], title: 'A consolidar', hint: 'No llegaste al mínimo del rango: repite el peso o vuelve al anterior.' },
    { kinds: ['stalled'], title: 'Estancados', hint: 'Llevan 3 sesiones o más sin mejorar su mejor marca.' },
    { kinds: ['new'], title: 'Sin datos aún', hint: 'Entrena la rutina para tener referencia (cada rutina progresa por separado).' },
  ]

  return (
    <div className="space-y-4 px-4 pb-4 pt-1">
      <Card className="p-4 text-sm text-muted">
        <b className="text-ink">Doble progresión:</b> mantén el peso y suma repeticiones hasta llegar al tope del rango en todas las series; entonces sube peso y las repeticiones bajan un poco.
        Si anotas las reps en reserva y todas las series fueron fáciles (3+), te propone subir antes; si no llegas al mínimo, a consolidar o volver al peso anterior. Cada rutina progresa por separado, porque el orden y la fatiga cambian. Durante el entreno verás el objetivo de cada serie en gris.
        {!settings.progressionHints && (
          <span className="mt-2 block text-amber-700">
            Los objetivos en el entreno están desactivados.{' '}
            <Link className="font-semibold underline" to="/settings">
              Activar
            </Link>
          </span>
        )}
      </Card>
      {groups.map((g) => {
        const list = items.filter((x) => g.kinds.includes(x.p.kind))
        if (!list.length) return null
        return (
          <section key={g.title}>
            <div className="mb-2 px-1">
              <h3 className="font-bold">
                {g.title} <span className="text-faint">· {list.length}</span>
              </h3>
              <p className="text-xs text-muted">{g.hint}</p>
            </div>
            <Card className="divide-y divide-line">
              {list.map((x) => (
                <div key={x.key} className="p-3">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{x.name}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${KIND_STYLE[x.p.kind]}`}>{KIND_LABEL[x.p.kind]}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-faint">{x.routine}</div>
                  <div className="mt-1 text-sm text-ink-2">{x.p.message}</div>
                  {x.best != null && x.best > 0 && (
                    <div className="mt-1 text-xs text-muted">
                      1RM estimado {formatKg(Math.round(x.best * 2) / 2)} kg
                      {x.trend != null && (
                        <span className={x.trend > 0.5 ? 'text-emerald-700' : x.trend < -0.5 ? 'text-red-700' : ''}>
                          {' '}
                          · {x.trend > 0 ? '▲' : x.trend < 0 ? '▼' : '='} {Math.abs(x.trend).toFixed(1).replace('.', ',')} % en las últimas sesiones
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </Card>
          </section>
        )
      })}
    </div>
  )
}

function toBars(m: Record<TrackedMuscle, number>): WeekMuscle[] {
  return TRACKED_MUSCLES.filter((k) => m[k] > 0)
    .map((muscle) => ({ muscle, sets: m[muscle], frequency: 0, status: 'ok' as const }))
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
