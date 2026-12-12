import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { deleteExercise } from '../db/repo'
import { formatKg, formatSet, formatShortDate } from '../lib/format'
import { estimate1RM, exerciseBests } from '../lib/stats'
import { GRIP_LABEL, type Variant } from '../lib/variant'
import type { Grip } from '../db/types'
import { ExerciseForm } from '../components/ExerciseForm'
import { useConfirm } from '../components/confirm'
import { Button, Card, Empty, Header, Spinner } from '../components/ui'

type Metric = 'weight' | 'rm'

/** Gráfica mínima en SVG (sin dependencias). */
function LineChart({ points }: { points: { x: number; y: number; label: string }[] }) {
  if (points.length < 2) return <p className="py-6 text-center text-sm text-faint">Necesitas al menos 2 sesiones para ver la evolución.</p>
  const W = 320
  const H = 140
  const P = 8
  const ys = points.map((p) => p.y)
  const min = Math.min(...ys)
  const max = Math.max(...ys)
  const span = max - min || 1
  const sx = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P)
  const sy = (y: number) => H - P - ((y - min) / span) * (H - 2 * P)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth={2.5} strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={sx(i)} cy={sy(p.y)} r={3.5} fill="var(--color-accent)" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-xs text-faint">
        <span>
          {points[0].label} · {formatKg(points[0].y)} kg
        </span>
        <span>
          {points[points.length - 1].label} · {formatKg(points[points.length - 1].y)} kg
        </span>
      </div>
    </div>
  )
}

export default function ExerciseDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exMap = useExerciseMap()
  const workouts = useFinishedWorkouts()
  const [metric, setMetric] = useState<Metric>('weight')
  const [editing, setEditing] = useState(false)
  const [grip, setGrip] = useState<Grip | null | 'all'>('all')
  const [ask, dialog] = useConfirm()

  const sessions = useMemo(() => {
    if (!workouts) return []
    return workouts
      .map((w) => {
        const blocks = w.exercises.filter((e) => e.exerciseId === id && (grip === 'all' || (e.grip ?? null) === grip))
        const sets = blocks.flatMap((e) => e.sets.filter((s) => s.completed))
        return { w, sets, grips: [...new Set(blocks.map((e) => e.grip ?? null))] }
      })
      .filter((x) => x.sets.length > 0)
  }, [workouts, id, grip])

  // agarres con los que se ha hecho el ejercicio (null = sin indicar)
  const usedGrips = useMemo(
    () => [...new Set((workouts ?? []).flatMap((w) => w.exercises.filter((e) => e.exerciseId === id).map((e) => e.grip ?? null)))],
    [workouts, id],
  )

  const ex = exMap?.get(id!)
  if (!exMap || !workouts) return <Spinner />
  if (!ex) return <Empty>Ejercicio no encontrado.</Empty>

  const bests = exerciseBests(workouts, (e: Variant) => e.exerciseId === ex.id && (grip === 'all' || (e.grip ?? null) === grip))
  const points = [...sessions].reverse().map(({ w, sets }) => {
    const work = sets.filter((s) => s.type !== 'warmup')
    const y =
      metric === 'weight'
        ? Math.max(0, ...work.map((s) => s.weightKg ?? 0))
        : Math.max(0, ...work.map((s) => estimate1RM(s.weightKg ?? 0, s.reps ?? 0)))
    return { x: w.startedAt, y, label: formatShortDate(w.startedAt) }
  })

  return (
    <>
      {dialog}
      <Header
        title={ex.name}
        left={
          <button className="text-muted" onClick={() => navigate(-1)}>
            ‹ Volver
          </button>
        }
        right={
          ex.isCustom ? (
            <button className="text-accent" onClick={() => setEditing(true)}>
              Editar
            </button>
          ) : undefined
        }
      />
      <div className="space-y-4 p-4">
        <p className="text-sm text-muted">
          {ex.muscleGroup} · {ex.equipment}
        </p>

        {usedGrips.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Agarre">
            {(['all', ...usedGrips] as const).map((g) => (
              <button
                key={g ?? 'none'}
                onClick={() => setGrip(g)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${grip === g ? 'bg-ink text-white' : 'bg-field text-ink-2'}`}
              >
                {g === 'all' ? 'Todos los agarres' : g ? GRIP_LABEL[g] : 'Sin indicar'}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <Card className="p-2">
            <div className="text-xs text-faint">Peso máx.</div>
            <div className="font-semibold">{formatKg(bests.maxWeight)} kg</div>
          </Card>
          <Card className="p-2">
            <div className="text-xs text-faint">1RM est.</div>
            <div className="font-semibold">{formatKg(Math.round(bests.best1RM * 10) / 10)} kg</div>
          </Card>
          <Card className="p-2">
            <div className="text-xs text-faint">Máx. reps</div>
            <div className="font-semibold">{bests.maxReps}</div>
          </Card>
        </div>

        <Card className="p-4">
          <div className="mb-3 flex gap-2">
            {(
              [
                ['weight', 'Peso máximo'],
                ['rm', '1RM estimado'],
              ] as [Metric, string][]
            ).map(([m, l]) => (
              <button
                key={m}
                onClick={() => setMetric(m)}
                className={`rounded-full px-3 py-1 text-xs ${metric === m ? 'bg-accent text-white' : 'bg-field text-ink-2'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <LineChart points={points} />
        </Card>

        <h2 className="pt-2 font-semibold">Historial</h2>
        {sessions.length === 0 && <Empty>Aún no has hecho este ejercicio.</Empty>}
        {sessions.map(({ w, sets, grips }) => (
          <Link key={w.id} to={`/history/${w.id}`} className="block">
            <Card className="p-3 active:bg-field">
              <div className="flex justify-between text-sm">
                <span className="font-medium">
                  {w.name}
                  {grips.some(Boolean) && <span className="font-normal text-muted"> · {grips.map((g) => (g ? GRIP_LABEL[g].toLowerCase() : 'sin agarre')).join(', ')}</span>}
                </span>
                <span className="text-faint">{formatShortDate(w.startedAt)}</span>
              </div>
              <div className="mt-1 text-sm text-ink-2">{sets.map((s) => formatSet(s)).join(' · ')}</div>
            </Card>
          </Link>
        ))}

        {ex.isCustom && (
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              if (!(await ask({ title: `¿Borrar "${ex.name}"?`, confirmLabel: 'Borrar', danger: true }))) return
              const ok = await deleteExercise(ex.id)
              if (ok) navigate('/exercises', { replace: true })
              else await ask({ title: 'No se puede borrar', message: 'Se usa en alguna rutina o entreno.', info: true })
            }}
          >
            Borrar ejercicio
          </Button>
        )}
      </div>
      {editing && <ExerciseForm open onClose={() => setEditing(false)} existing={ex} />}
    </>
  )
}
