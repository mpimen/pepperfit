import { Link } from 'react-router-dom'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { formatDuration, formatShortDate, formatVolume } from '../lib/format'
import { countPRs, workoutVolume } from '../lib/stats'
import { Card, Empty, Header, Spinner } from '../components/ui'

export default function History() {
  const workouts = useFinishedWorkouts()
  const exMap = useExerciseMap()

  return (
    <>
      <Header title="Historial" />
      {!workouts || !exMap ? (
        <Spinner />
      ) : workouts.length === 0 ? (
        <Empty>Todavía no has terminado ningún entreno.</Empty>
      ) : (
        <div className="space-y-3 p-4">
          {workouts.map((w) => {
            const prs = countPRs(w, workouts)
            return (
              <Link key={w.id} to={`/history/${w.id}`} className="block">
                <Card className="p-4 active:bg-field">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate font-semibold">{w.name}</h3>
                    <span className="shrink-0 text-xs text-faint">{formatShortDate(w.startedAt)}</span>
                  </div>
                  <div className="mt-1 flex gap-4 text-sm text-muted">
                    <span>⏱ {formatDuration((w.finishedAt ?? w.startedAt) - w.startedAt)}</span>
                    <span>{formatVolume(workoutVolume(w))}</span>
                    {prs > 0 && <span className="text-amber-600">🏆 {prs} PR</span>}
                  </div>
                  <ul className="mt-2 space-y-0.5 text-sm text-ink-2">
                    {w.exercises.slice(0, 5).map((e) => (
                      <li key={e.id} className="truncate">
                        {e.sets.length} × {exMap.get(e.exerciseId)?.name ?? '?'}
                      </li>
                    ))}
                    {w.exercises.length > 5 && <li className="text-faint">y {w.exercises.length - 5} más…</li>}
                  </ul>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
