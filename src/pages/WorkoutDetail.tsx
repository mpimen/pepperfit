import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/schema'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { createRoutineFromWorkout, deleteWorkout } from '../db/repo'
import { formatDate, formatDuration, formatRepRange, formatSet, formatVolume, workoutExerciseName } from '../lib/format'
import { dayKey } from '../lib/calendar'
import { exerciseBests, workoutSetCount, workoutVolume } from '../lib/stats'
import { isPR } from '../lib/celebrate'
import { sameVariant, variantName } from '../lib/variant'
import { useConfirm } from '../components/confirm'
import { ActionList, Card, Header, Sheet, Spinner } from '../components/ui'

const TYPE_SHORT = { warmup: 'C', dropset: 'D', failure: 'F', normal: '' } as const

export default function WorkoutDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const workout = useLiveQuery(() => db.workouts.get(id!), [id])
  const all = useFinishedWorkouts()
  const exMap = useExerciseMap()
  const [menu, setMenu] = useState(false)
  const [ask, dialog, askText] = useConfirm()

  if (workout === undefined || !all || !exMap) return <Spinner />
  if (!workout) {
    return (
      <>
        <Header title="Entreno" left={<Link to="/history">‹ Volver</Link>} />
        <p className="p-6 text-center text-faint">Este entreno ya no existe.</p>
      </>
    )
  }

  return (
    <>
      {dialog}
      <Header
        title={workout.name}
        left={
          <button className="text-muted" onClick={() => navigate(historyDayUrl(workout.startedAt))}>
            ‹ Historial
          </button>
        }
        right={
          <button className="px-2 text-xl text-muted" onClick={() => setMenu(true)} aria-label="Opciones">
            ⋯
          </button>
        }
      />
      <div className="space-y-4 p-4">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{formatDate(workout.startedAt)}</p>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <Card className="p-2">
              <div className="text-xs text-faint">Duración</div>
              <div className="font-semibold">{formatDuration((workout.finishedAt ?? workout.startedAt) - workout.startedAt)}</div>
            </Card>
            <Card className="p-2">
              <div className="text-xs text-faint">Volumen</div>
              <div className="font-semibold">{formatVolume(workoutVolume(workout))}</div>
            </Card>
            <Card className="p-2">
              <div className="text-xs text-faint">Series</div>
              <div className="font-semibold">{workoutSetCount(workout)}</div>
            </Card>
          </div>
        </div>

        {workout.exercises.map((e) => {
          const before = exerciseBests(all, (x) => sameVariant(x, e), workout.startedAt)
          let n = 0
          return (
            <Card key={e.id} className="p-4">
              <div className="flex items-baseline justify-between gap-2">
                <Link to={`/exercises/${e.exerciseId}`} className="font-semibold text-accent">
                  {variantName(workoutExerciseName(e, exMap), e.grip)}
                </Link>
                {formatRepRange(e.repsMin, e.repsMax) && <span className="shrink-0 text-xs text-faint">{formatRepRange(e.repsMin, e.repsMax)}</span>}
              </div>
              {e.notes && <p className="mt-1 text-sm text-muted">{e.notes}</p>}
              <ul className="mt-2 space-y-1 text-sm">
                {e.sets.map((s) => {
                  if (s.type !== 'warmup') n++
                  const pr = isPR(s, before)
                  return (
                    <li key={s.id} className="flex items-center gap-3">
                      <span className="w-5 text-center font-semibold text-faint">{TYPE_SHORT[s.type] || n}</span>
                      <span className="flex-1">{formatSet(s)}</span>
                      {pr && <span className="text-xs text-amber-600">🏆 PR</span>}
                    </li>
                  )
                })}
              </ul>
            </Card>
          )
        })}
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title="Opciones">
        <ActionList
          actions={[
            {
              label: 'Guardar como rutina nueva',
              onClick: async () => {
                setMenu(false)
                const name = await askText({ title: 'Guardar como rutina nueva', defaultValue: workout.name, placeholder: 'Nombre de la rutina', confirmLabel: 'Guardar rutina' })
                if (!name) return
                await createRoutineFromWorkout(workout, name)
                navigate('/')
              },
            },
            {
              label: 'Borrar entreno',
              danger: true,
              onClick: async () => {
                if (!(await ask({ title: '¿Borrar este entreno?', message: 'Se quitará del historial.', confirmLabel: 'Borrar', danger: true }))) return
                await deleteWorkout(workout.id)
                navigate(historyDayUrl(workout.startedAt), { replace: true })
              },
            },
          ]}
        />
      </Sheet>
    </>
  )
}

/** Historial abierto en el mes y el día del entreno. */
function historyDayUrl(ts: number): string {
  const d = dayKey(ts)
  return `/history?m=${d.slice(0, 7)}&d=${d}`
}
