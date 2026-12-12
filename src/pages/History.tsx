import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import type { Exercise, Workout } from '../db/types'
import { dayKey, monthKey, parseMonthKey } from '../lib/calendar'
import { formatDuration, formatShortDate, formatVolume, workoutExerciseName } from '../lib/format'
import { countPRs, workoutVolume } from '../lib/stats'
import { MonthCalendar } from '../components/MonthCalendar'
import { Card, Empty, Header, Spinner } from '../components/ui'

export default function History() {
  const workouts = useFinishedWorkouts()
  const exMap = useExerciseMap()
  // mes y día en la URL: al volver de un entreno se mantiene donde estabas
  const [params, setParams] = useSearchParams()
  const now = new Date()
  const { year, month } = parseMonthKey(params.get('m')) ?? { year: now.getFullYear(), month: now.getMonth() }
  const selected = params.get('d')

  const byDay = useMemo(() => {
    const map = new Map<string, Workout[]>()
    for (const w of workouts ?? []) {
      const k = dayKey(w.startedAt)
      map.set(k, [...(map.get(k) ?? []), w])
    }
    return map
  }, [workouts])

  const prefix = monthKey(year, month)
  const trained = useMemo(() => new Map([...byDay].filter(([k]) => k.startsWith(prefix)).map(([k, ws]) => [k, ws.length])), [byDay, prefix])

  function go(next: { m?: string; d?: string | null }) {
    const p: Record<string, string> = { m: next.m ?? prefix }
    const d = next.d === undefined ? selected : next.d
    if (d) p.d = d
    setParams(p, { replace: true })
  }

  if (!workouts || !exMap) {
    return (
      <>
        <Header large title="Historial" />
        <Spinner />
      </>
    )
  }

  const monthWorkouts = workouts.filter((w) => dayKey(w.startedAt).startsWith(prefix))
  const shown = selected ? (byDay.get(selected) ?? []) : monthWorkouts

  return (
    <>
      <Header large title="Historial" />
      {workouts.length === 0 ? (
        <Empty>Cuando termines tu primer entreno aparecerá aquí, marcado en el calendario.</Empty>
      ) : (
        <div className="space-y-4 p-4">
          <Card className="p-3">
            <MonthCalendar
              year={year}
              month={month}
              trained={trained}
              selected={selected}
              onMonth={(m) => go({ m: monthKey(m.year, m.month), d: null })}
              onSelect={(d) => go({ d })}
            />
            <p className="mt-2 border-t border-line/70 pt-2 text-center text-sm text-muted">
              {monthWorkouts.length === 0
                ? 'Ningún entreno este mes'
                : `${monthWorkouts.length} ${monthWorkouts.length === 1 ? 'entreno' : 'entrenos'} en ${trained.size} ${trained.size === 1 ? 'día' : 'días'}`}
            </p>
          </Card>

          {selected && (
            <div className="flex items-baseline justify-between px-1">
              <h2 className="font-semibold first-letter:uppercase">
                {new Date(`${selected}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
              </h2>
              <button className="shrink-0 text-sm font-semibold text-accent" onClick={() => go({ d: null })}>
                Ver el mes
              </button>
            </div>
          )}

          <div className="space-y-3">
            {shown.length === 0 && <p className="py-6 text-center text-sm text-faint">Nada que mostrar: elige un día marcado o cambia de mes.</p>}
            {shown.map((w) => (
              <WorkoutCard key={w.id} w={w} all={workouts} exMap={exMap} />
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function WorkoutCard({ w, all, exMap }: { w: Workout; all: Workout[]; exMap: Map<string, Exercise> }) {
  const prs = countPRs(w, all)
  return (
    <Link to={`/history/${w.id}`} className="block">
      <Card className="p-4 active:bg-field">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate font-semibold">{w.name}</h3>
          <span className="shrink-0 text-xs text-faint">{formatShortDate(w.startedAt)}</span>
        </div>
        <div className="mt-1 flex gap-4 text-sm text-muted">
          <span>⏱ {formatDuration((w.finishedAt ?? w.startedAt) - w.startedAt)}</span>
          <span>{formatVolume(workoutVolume(w))}</span>
          {prs > 0 && <span className="text-warn">🏆 {prs} PR</span>}
        </div>
        <ul className="mt-2 space-y-0.5 text-sm text-ink-2">
          {w.exercises.slice(0, 5).map((e) => (
            <li key={e.id} className="truncate">
              {e.sets.length} × {workoutExerciseName(e, exMap)}
            </li>
          ))}
          {w.exercises.length > 5 && <li className="text-faint">y {w.exercises.length - 5} más…</li>}
        </ul>
      </Card>
    </Link>
  )
}
