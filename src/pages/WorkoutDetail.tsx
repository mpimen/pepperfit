import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db } from '../db/schema'
import { useExerciseMap, useFinishedWorkouts } from '../db/hooks'
import { createRoutineFromWorkout, deleteWorkout, saveWorkout } from '../db/repo'
import type { Workout } from '../db/types'
import { NumInput } from '../components/SetRow'
import { editSet, removeSet } from '../lib/workout-edit'
import { formatDate, formatDuration, formatRepRange, formatSet, formatVolume, workoutExerciseName } from '../lib/format'
import { dayKey } from '../lib/calendar'
import { exerciseBests, summarizeWorkout, workoutSetCount, workoutVolume } from '../lib/stats'
import { isPR } from '../lib/celebrate'
import { sameVariant, variantName } from '../lib/variant'
import { useConfirm } from '../components/confirm'
import { ActionList, Card, Header, IronCard, Sheet, Spinner, Stat } from '../components/ui'

const TYPE_SHORT = { warmup: 'C', dropset: 'D', failure: 'F', normal: '' } as const

export default function WorkoutDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const workout = useLiveQuery(() => db.workouts.get(id!), [id])
  const all = useFinishedWorkouts()
  const exMap = useExerciseMap()
  const [menu, setMenu] = useState(false)
  const [params, setParams] = useSearchParams()
  // al editar se trabaja sobre una copia que se guarda en cada cambio (como el entreno en curso: sin debounce)
  const [draft, setDraft] = useState<Workout | null>(null)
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

  const shown = draft ?? workout
  const change = (next: Workout) => {
    setDraft(next)
    void saveWorkout(next)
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
          draft ? (
            <button className="px-2 font-semibold text-accent" onClick={() => setDraft(null)}>
              Listo
            </button>
          ) : (
            <button className="px-2 text-xl text-muted" onClick={() => setMenu(true)} aria-label="Opciones">
              ⋯
            </button>
          )
        }
      />
      <div className="space-y-4 p-4">
        {params.get('resumen') && <FinishedBanner summary={summarizeWorkout(workout, all)} exMap={exMap} routineName={workout.name} onClose={() => setParams({}, { replace: true })} />}
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{formatDate(workout.startedAt)}</p>
          <Card className="mt-2 grid grid-cols-3 divide-x divide-line py-3 text-center">
            <Stat label="Duración" value={formatDuration((workout.finishedAt ?? workout.startedAt) - workout.startedAt)} />
            <Stat label="Volumen" value={formatVolume(workoutVolume(workout))} />
            <Stat label="Series" value={workoutSetCount(workout)} />
          </Card>
        </div>

        {draft && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">Corrige kg y reps; se guarda al momento y recalcula tus récords y la progresión.</p>}

        {shown.exercises.map((e) => {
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
                      {draft ? (
                        <>
                          <div className="flex flex-1 items-center gap-2">
                            <div className="w-20">
                              <NumInput value={s.weightKg} placeholder="kg" decimal done={false} onChange={(v) => change(editSet(draft, e.id, s.id, { weightKg: v }))} />
                            </div>
                            <span className="text-faint">×</span>
                            <div className="w-16">
                              <NumInput value={s.reps} placeholder="reps" done={false} onChange={(v) => change(editSet(draft, e.id, s.id, { reps: v }))} />
                            </div>
                          </div>
                          <button className="px-2 text-bad" aria-label="Borrar serie" onClick={() => change(removeSet(draft, e.id, s.id))}>
                            ✕
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1">{formatSet(s)}</span>
                          {pr && <span className="text-xs text-warn">🏆 PR</span>}
                        </>
                      )}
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
            { label: 'Editar entreno', onClick: () => (setDraft(workout), setMenu(false)) },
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

function FinishedBanner({
  summary,
  exMap,
  routineName,
  onClose,
}: {
  summary: ReturnType<typeof summarizeWorkout>
  exMap: Map<string, { name: string }>
  routineName: string
  onClose: () => void
}) {
  const pct = summary.volumeChangePct
  return (
    <IronCard className="p-5 pl-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-iron-ink/60">Entreno terminado</div>
          <h2 className="mt-1 text-[26px] font-extrabold leading-tight tracking-[-0.02em]">{summary.prs.length > 0 ? '¡Nuevos récords! 🏆' : 'Buen trabajo 💪'}</h2>
        </div>
        <button className="px-1 text-iron-ink/60" onClick={onClose} aria-label="Cerrar">
          ✕
        </button>
      </div>
      {summary.prs.length > 0 && (
        <p className="mt-3 text-sm font-semibold text-warn-fill">
          🏆 {summary.prs.length} {summary.prs.length === 1 ? 'récord' : 'récords'}: {summary.prs.map((e) => variantName(workoutExerciseName(e, exMap), e.grip)).join(', ')}
        </p>
      )}
      {pct !== null && Math.abs(pct) >= 0.5 && (
        <p className={`mt-1 text-sm ${pct > 0 ? 'font-semibold text-iron-good' : 'text-iron-ink/70'}`}>
          Volumen {pct > 0 ? '+' : ''}
          {Math.round(pct)} % respecto a la última vez de «{routineName}» ({formatVolume(summary.previousVolume!)}).
        </p>
      )}
      {summary.prs.length === 0 && (pct === null || Math.abs(pct) < 0.5) && <p className="mt-2 text-sm text-iron-ink/70">{summary.sets} series y {formatVolume(summary.volume)} levantados.</p>}
    </IronCard>
  )
}
