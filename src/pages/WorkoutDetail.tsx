import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/schema'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { createRoutineFromWorkout, deleteWorkout } from '../db/repo'
import { formatDate, formatDuration, formatSet, formatVolume } from '../lib/format'
import { exerciseBests, estimate1RM, workoutSetCount, workoutVolume } from '../lib/stats'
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
  const [ask, dialog] = useConfirm()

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
          <button className="text-muted" onClick={() => navigate('/history')}>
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
          const before = exerciseBests(all, e.exerciseId, workout.startedAt)
          const firstTime = before.maxWeight === 0 && before.best1RM === 0
          let n = 0
          return (
            <Card key={e.id} className="p-4">
              <Link to={`/exercises/${e.exerciseId}`} className="font-semibold text-accent">
                {exMap.get(e.exerciseId)?.name ?? 'Ejercicio borrado'}
              </Link>
              {e.notes && <p className="mt-1 text-sm text-muted">{e.notes}</p>}
              <ul className="mt-2 space-y-1 text-sm">
                {e.sets.map((s) => {
                  if (s.type !== 'warmup') n++
                  const kg = s.weightKg ?? 0
                  const reps = s.reps ?? 0
                  const pr =
                    !firstTime && s.type !== 'warmup' && (kg > before.maxWeight || estimate1RM(kg, reps) > before.best1RM + 0.01)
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
                const name = prompt('Nombre de la rutina', workout.name)
                if (!name) return
                await createRoutineFromWorkout(workout, name)
                setMenu(false)
                navigate('/')
              },
            },
            {
              label: 'Borrar entreno',
              danger: true,
              onClick: async () => {
                if (!(await ask({ title: '¿Borrar este entreno?', message: 'Se quitará del historial.', confirmLabel: 'Borrar', danger: true }))) return
                await deleteWorkout(workout.id)
                navigate('/history', { replace: true })
              },
            },
          ]}
        />
      </Sheet>
    </>
  )
}
