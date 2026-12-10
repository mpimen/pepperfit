import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useActiveWorkout, useExerciseMap, useFinishedWorkouts, useRoutines, useSettings } from '../db/hooks'
import { needsBackupReminder } from '../lib/backup'
import { deleteRoutine, saveRoutine, startEmptyWorkout, startWorkoutFromRoutine } from '../db/repo'
import type { Routine } from '../db/types'
import { uid } from '../lib/id'
import { useConfirm } from '../components/confirm'
import { ActionList, Button, Card, Empty, Header, Sheet, Spinner } from '../components/ui'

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
      <Header title="Entrenar" />
      <div className="space-y-6 p-4">
        {remindBackup && (
          <Link to="/settings" className="block rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
            <b>Haz una copia de seguridad.</b> Tus entrenos solo están en este dispositivo; exporta una copia en Ajustes para no perderlos.
          </Link>
        )}
        <button
          className="flex w-full items-center gap-4 rounded-2xl bg-gradient-to-br from-accent to-orange-500 p-5 text-left text-white shadow-lg shadow-accent/25 transition active:scale-[0.99]"
          onClick={() => start()}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-2xl">+</span>
          <span>
            <span className="block text-lg font-bold">Entreno rápido</span>
            <span className="block text-sm text-white/85">Empieza sin rutina y añade ejercicios sobre la marcha</span>
          </span>
        </button>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">Mis rutinas</h2>
            <Link to="/routines/new" className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent">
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
