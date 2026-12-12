import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useActiveWorkout, useExerciseMap, useFinishedWorkouts, useRoutines, useSettings } from '../db/hooks'
import { needsBackupReminder } from '../lib/backup'
import { deleteRoutine, saveRoutine, startEmptyWorkout, startWorkoutFromRoutine } from '../db/repo'
import type { Routine } from '../db/types'
import { uid } from '../lib/id'
import { useConfirm } from '../components/confirm'
import { ActionList, Button, Card, Empty, Header, IronCard, Sheet, Spinner } from '../components/ui'
import { ProgressRings } from '../components/ProgressRings'
import { nextRoutine, weekPlanFor, weekProgress } from '../coach/week'
import { agoLabel } from '../lib/format'

export default function WorkoutHome() {
  const routines = useRoutines()
  const exMap = useExerciseMap()
  const active = useActiveWorkout()
  const finished = useFinishedWorkouts()
  const settings = useSettings()
  const remindBackup = !!finished && !!settings && needsBackupReminder(finished.length, settings.lastBackupAt)
  const navigate = useNavigate()
  const [menu, setMenu] = useState<Routine | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [ask, dialog] = useConfirm()
  const [now] = useState(() => Date.now())
  const plan = routines && finished && settings ? weekPlanFor(settings.weekPlan, routines, finished, now).items : null
  const next = routines && finished && plan ? nextRoutine(routines, plan, finished, now) : null
  const week = routines && finished && plan ? weekProgress(finished, routines, plan, now) : null

  async function start(routineId?: string) {
    if (active) {
      setBlocked(true)
      return
    }
    if (routineId) await startWorkoutFromRoutine(routineId)
    else await startEmptyWorkout()
    navigate('/workout')
  }

  return (
    <>
      {dialog}
      <Header large title="Entrenar" />
      <div className="space-y-6 p-4">
        {remindBackup && (
          <Link to="/settings" className="block rounded-2xl bg-warn-soft p-4 text-sm text-warn">
            <b>Haz una copia de seguridad.</b> Tus entrenos solo están en este dispositivo; exporta una copia en Ajustes para no perderlos.
          </Link>
        )}
        {next && (
          <IronCard className="p-5 pl-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-iron-ink/60">{next.trainedToday ? 'Hoy ya has entrenado ✓' : 'Hoy toca'}</div>
            <h2 className={`mt-1 font-extrabold leading-tight tracking-[-0.02em] ${next.trainedToday ? 'text-xl' : 'text-[28px]'}`}>
              {next.trainedToday && <span className="font-semibold text-iron-ink/70">Próximo: </span>}
              {next.routine.name || 'Sin nombre'}
            </h2>
            <p className="mt-0.5 text-sm text-iron-ink/70">
              {next.routine.exercises.length} ejercicios · {next.routine.exercises.reduce((n, e) => n + e.sets, 0)} series
              {next.lastAt !== null && ` · ${agoLabel(next.lastAt, now)}`}
            </p>
            {next.trainedToday ? (
              <button className="mt-4 w-full rounded-xl bg-iron-2 px-4 py-3 text-[15px] font-bold text-iron-ink ring-1 ring-white/10 active:scale-[0.98]" onClick={() => start(next.routine.id)}>
                Empezar igualmente
              </button>
            ) : (
              <Button className="mt-4 w-full" onClick={() => start(next.routine.id)}>
                ▶ Empezar
              </Button>
            )}
          </IronCard>
        )}

        {week && week.sessions > 0 && (
          <Card className="p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-bold tracking-tight">Esta semana</h2>
              {week.streak > 0 && <span className="text-sm font-semibold text-accent">🔥 {week.streak} {week.streak === 1 ? 'semana' : 'semanas'}</span>}
            </div>
            <ProgressRings
              rings={[
                { value: week.workouts / week.sessions, color: 'var(--color-accent)', label: <><b className="tabular-nums">{week.workouts}/{week.sessions}</b> entrenos</> },
                { value: week.plannedSets ? week.doneSets / week.plannedSets : 0, color: 'var(--color-done)', label: <><b className="tabular-nums">{week.doneSets}/{week.plannedSets}</b> series</> },
              ]}
            />
          </Card>
        )}

        <button
          className="flex w-full items-center gap-4 rounded-2xl bg-card p-4 text-left ring-1 ring-line transition active:scale-[0.99] active:bg-field"
          onClick={() => start()}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-2xl font-bold text-accent">+</span>
          <span>
            <span className="block font-bold">Entreno rápido</span>
            <span className="block text-sm text-muted">Sin rutina; añade ejercicios sobre la marcha</span>
          </span>
        </button>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Mis rutinas</h2>
            <Link to="/routines/new" className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent">
              + Nueva rutina
            </Link>
          </div>
          {!routines || !exMap ? (
            <Spinner />
          ) : routines.length === 0 ? (
            <Empty>
              Aún no tienes rutinas.
              <br />
              Crea una (p.ej. "Pecho y tríceps") y úsala cada vez que entrenes: se te sugerirán los pesos y reps de la última vez.
            </Empty>
          ) : (
            <div className="space-y-3">
              {routines.map((r) => (
                <Card key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[17px] font-bold tracking-tight">{r.name}</h3>
                    <button className="-mr-2 -mt-1 px-2 text-xl leading-none text-muted" onClick={() => setMenu(r)} aria-label="Opciones">
                      ⋯
                    </button>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {r.exercises.map((e) => exMap.get(e.exerciseId)?.name ?? '?').join(', ') || 'Sin ejercicios'}
                  </p>
                  <Button className="mt-3 w-full" onClick={() => start(r.id)} disabled={r.exercises.length === 0}>
                    Empezar rutina
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>

      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name}>
        {menu && (
          <ActionList
            actions={[
              { label: 'Editar rutina', onClick: () => navigate(`/routines/${menu.id}`) },
              {
                label: 'Duplicar',
                onClick: async () => {
                  await saveRoutine({ ...menu, id: uid(), name: `${menu.name} (copia)`, createdAt: undefined, exercises: menu.exercises.map((e) => ({ ...e, id: uid() })) })
                  setMenu(null)
                },
              },
              {
                label: 'Borrar rutina',
                danger: true,
                onClick: async () => {
                  const ok = await ask({
                    title: `¿Borrar "${menu.name}"?`,
                    message: 'El historial de entrenos se conserva.',
                    confirmLabel: 'Borrar',
                    danger: true,
                  })
                  if (ok) {
                    await deleteRoutine(menu.id)
                    setMenu(null)
                  }
                },
              },
            ]}
          />
        )}
      </Sheet>

      <Sheet open={blocked} onClose={() => setBlocked(false)} title="Ya tienes un entreno en curso">
        <div className="flex flex-col gap-2 p-4">
          <p className="mb-2 text-sm text-muted">Termínalo o descártalo antes de empezar otro.</p>
          <Button onClick={() => navigate('/workout')}>Volver al entreno</Button>
          <Button variant="secondary" onClick={() => setBlocked(false)}>
            Cancelar
          </Button>
        </div>
      </Sheet>
    </>
  )
}
