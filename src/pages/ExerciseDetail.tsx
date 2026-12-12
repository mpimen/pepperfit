import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { deleteExercise } from '../db/repo'
import { formatKg, formatSet, formatShortDate } from '../lib/format'
import { exerciseBests, repRecords, sessionPoints } from '../lib/stats'
import { LineChart } from '../components/LineChart'
import { useSettings } from '../db/hooks'
import { GRIP_LABEL, type Variant } from '../lib/variant'
import type { Grip } from '../db/types'
import { ExerciseForm } from '../components/ExerciseForm'
import { useConfirm } from '../components/confirm'
import { ExerciseThumb, useHasOwnPhoto } from '../components/ExerciseThumb'
import { removeExercisePhoto, setExercisePhoto } from '../db/repo'
import { resizePhoto } from '../lib/photo'
import { Button, Card, Empty, Header, Spinner } from '../components/ui'

type Metric = 'weight' | 'rm'

export default function ExerciseDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const exMap = useExerciseMap()
  const workouts = useFinishedWorkouts()
  const settings = useSettings()
  const [metric, setMetric] = useState<Metric>('weight')
  const [editing, setEditing] = useState(false)
  const [grip, setGrip] = useState<Grip | null | 'all'>('all')
  const [ask, dialog] = useConfirm()
  const hasOwnPhoto = useHasOwnPhoto(id ?? '')
  const fileRef = useRef<HTMLInputElement>(null)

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

  const match = (e: Variant) => e.exerciseId === ex.id && (grip === 'all' || (e.grip ?? null) === grip)
  const bests = exerciseBests(workouts, match)
  const records = repRecords(workouts, match)
  // en ejercicios de peso corporal se suma tu peso (si lo has indicado en Ajustes): el kg apuntado es lastre o asistencia
  const bodyweight = ex.equipment === 'Peso corporal' ? (settings?.bodyWeightKg ?? 0) : 0
  const points = sessionPoints(workouts, match, bodyweight).map((p) => ({
    x: p.t,
    y: Math.round((metric === 'weight' ? p.maxWeight : p.e1rm) * 10) / 10,
    label: formatShortDate(p.t),
  }))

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
        <div className="flex items-center gap-4">
          <ExerciseThumb exercise={ex} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">
              {ex.muscleGroup} · {ex.equipment}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="secondary" className="!px-3 !py-1.5 text-sm" onClick={() => fileRef.current?.click()}>
                {hasOwnPhoto ? 'Cambiar foto' : 'Añadir foto'}
              </Button>
              {hasOwnPhoto && (
                <Button variant="secondary" className="!px-3 !py-1.5 text-sm" onClick={() => void removeExercisePhoto(ex.id)}>
                  Quitar foto
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                try {
                  await setExercisePhoto(ex.id, await resizePhoto(file))
                } catch {
                  await ask({ title: 'No se pudo usar la foto', message: 'Prueba con otra imagen (JPG o PNG).', info: true })
                }
              }}
            />
          </div>
        </div>

        {usedGrips.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Agarre">
            {(['all', ...usedGrips] as const).map((g) => (
              <button
                key={g ?? 'none'}
                onClick={() => setGrip(g)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${grip === g ? 'bg-iron text-iron-ink' : 'bg-field text-ink-2'}`}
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

        {records.length > 0 && (
          <Card className="p-4">
            <h2 className="mb-2 font-semibold">Mejor peso por repeticiones</h2>
            <ul className="grid grid-cols-3 gap-2 text-center">
              {records.map((r) => (
                <li key={r.reps} className="rounded-xl bg-field p-2">
                  <div className="text-xs text-faint">{r.reps === 1 ? '1 rep' : `${r.reps}+ reps`}</div>
                  <div className="font-semibold tabular-nums">{formatKg(r.weightKg)} kg</div>
                  <div className="text-[10px] text-faint">{formatShortDate(r.t)}</div>
                </li>
              ))}
            </ul>
          </Card>
        )}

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
          {bodyweight > 0 && <p className="mt-2 text-xs text-faint">Incluye tu peso corporal ({formatKg(bodyweight)} kg) más el lastre que apuntes.</p>}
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
