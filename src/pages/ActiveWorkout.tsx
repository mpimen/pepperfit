import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../db/schema'
import { useExerciseMap, useSettings } from '../db/hooks'
import {
  buildExercisesToAdd,
  regripExercise,
  incrementFor,
  createRoutineFromWorkout,
  discardWorkout,
  finishWorkout,
  getActiveWorkout,
  getFinishedWorkoutsDesc,
  newSetFor,
  routineDiffers,
  saveWorkout,
  updateRoutineFromWorkout,
} from '../db/repo'
import type { Grip, SetType, Workout, WorkoutExercise, WorkoutSet } from '../db/types'
import { GRIP_LABEL, gripsFor, sameVariant, variantName } from '../lib/variant'
import { normalizeSupersets, restsAfter, supersetPositions, toggleSupersetWithNext } from '../lib/superset'
import { warmupSets } from '../lib/warmup'
import { PlateCalculator } from '../components/PlateCalculator'
import { formatClock } from '../lib/format'
import { unlockAudio } from '../lib/alert'
import { loadRest, saveRest, type RestState } from '../lib/rest'
import { exerciseBests, workoutSetCount } from '../lib/stats'
import { celebrateSet, type Celebration } from '../lib/celebrate'
import confetti from 'canvas-confetti'
import { ExercisePicker } from '../components/ExercisePicker'
import { RestTimer } from '../components/RestTimer'
import { SET_GRID, SetRow } from '../components/SetRow'
import { useConfirm } from '../components/confirm'
import { CoachPill } from '../components/CoachPill'
import { ExerciseThumb } from '../components/ExerciseThumb'
import { ActionList, Button, Card, Empty, Header, Sheet, Spinner } from '../components/ui'

type Menu =
  | { kind: 'exercise'; exIdx: number }
  | { kind: 'set'; exIdx: number; setIdx: number }
  | { kind: 'rest'; exIdx: number }
  | { kind: 'grip'; exIdx: number }
  | { kind: 'plates'; exIdx: number }
  | { kind: 'finish' }
  | { kind: 'routine-update'; done: Workout; routineId: string }
  | { kind: 'save-routine'; done: Workout }
  | null

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export default function ActiveWorkout() {
  const navigate = useNavigate()
  const exMap = useExerciseMap()
  const [w, setW] = useState<Workout | null>(null)
  const [menu, setMenu] = useState<Menu>(null)
  const [picker, setPicker] = useState<{ replace?: number } | null>(null)
  const [rest, setRestState] = useState<RestState | null>(loadRest)
  const [routineName, setRoutineName] = useState('')
  const [ask, dialog] = useConfirm()
  const [finished, setFinished] = useState<Workout[] | null>(null)
  const [cheer, setCheer] = useState<(Celebration & { id: number }) | null>(null)
  const settings = useSettings()
  const now = useNow()
  /** true tras un cambio del usuario; false al cargar y al terminar/descartar */
  const dirty = useRef(false)
  const closed = useRef(false)

  useEffect(() => {
    getActiveWorkout().then((a) => (a ? setW(a) : navigate('/', { replace: true })))
  }, [navigate])

  useEffect(() => {
    getFinishedWorkoutsDesc().then(setFinished)
  }, [])
  useEffect(() => {
    if (!cheer) return
    const t = setTimeout(() => setCheer(null), 2500)
    return () => clearTimeout(t)
  }, [cheer])

  const update = useCallback((fn: (w: Workout) => Workout) => {
    setW((prev) => {
      if (!prev) return prev
      dirty.current = true
      return fn(prev)
    })
  }, [])
  // Guardado inmediato en IndexedDB tras cada cambio (escrituras pequeñas; así no se pierde nada si cierras la app)
  useEffect(() => {
    if (w && dirty.current && !closed.current) void saveWorkout(w)
  }, [w])

  const setRest = useCallback((r: RestState | null) => {
    saveRest(r)
    setRestState(r)
  }, [])

  if (!w || !exMap) return <Spinner />
  const ssPos = supersetPositions(w.exercises)
  // peso de la próxima serie pendiente (para rellenar la calculadora)
  const nextWeight = (ex: WorkoutExercise) => {
    const s = ex.sets.find((x) => !x.completed && x.type !== 'warmup') ?? ex.sets[ex.sets.length - 1]
    return s?.weightKg ?? s?.target?.weightKg ?? s?.previous?.weightKg ?? null
  }
  const linkedWithNext = (list: WorkoutExercise[], i: number) => !!list[i].supersetId && list[i].supersetId === list[i + 1]?.supersetId
  const canWarmup = (i: number) => {
    const ex = w.exercises[i]
    if (ex.sets.some((s) => s.type === 'warmup')) return false
    const first = ex.sets[0]
    return (first?.weightKg ?? first?.target?.weightKg ?? first?.previous?.weightKg ?? 0) > 0
  }

  const updateEx = (i: number, fn: (e: WorkoutExercise) => WorkoutExercise) =>
    update((w) => ({ ...w, exercises: w.exercises.map((e, j) => (j === i ? fn(e) : e)) }))
  const updateSet = (i: number, s: number, patch: Partial<WorkoutSet>) =>
    updateEx(i, (e) => ({ ...e, sets: e.sets.map((x, k) => (k === s ? { ...x, ...patch } : x)) }))

  function toggleSet(i: number, s: number) {
    const ex = w!.exercises[i]
    const set = ex.sets[s]
    if (set.completed) {
      updateSet(i, s, { completed: false })
      return
    }
    // Al marcar ✓ sin escribir nada se acepta la sugerencia de la última sesión
    const hint = set.target ?? set.previous
    const weightKg = set.weightKg ?? hint?.weightKg ?? null
    const reps = set.reps ?? hint?.reps ?? null
    if (reps === null) return // nada que apuntar
    updateSet(i, s, { completed: true, weightKg, reps })
    celebrate({ ...set, weightKg, reps }, ex)
    // el audio solo se puede desbloquear dentro de un gesto del usuario (iOS): este tap es el momento
    unlockAudio()
    // en una superserie se pasa al siguiente ejercicio sin descanso; el calentamiento descansa como mucho 1 min
    const rest = !restsAfter(w!.exercises, i) ? 0 : set.type === 'warmup' ? Math.min(ex.restSeconds, 60) : ex.restSeconds
    if (rest > 0) setRest({ endsAt: Date.now() + rest * 1000, total: rest })
  }

  function addWarmup(i: number) {
    const ex = w!.exercises[i]
    const first = ex.sets.find((s) => s.type !== 'warmup')
    const kg = first?.weightKg ?? first?.target?.weightKg ?? first?.previous?.weightKg ?? 0
    const exercise = exMap!.get(ex.exerciseId)
    const ramp = warmupSets(kg, exercise?.equipment, incrementFor(exercise, ex.exerciseId))
    const sets: WorkoutSet[] = ramp.map((t) => ({ ...newSetFor({ ...ex, sets: [] }), type: 'warmup', previous: null, target: t }))
    updateEx(i, (e) => ({ ...e, sets: [...sets, ...e.sets] }))
  }

  function celebrate(set: WorkoutSet, ex: WorkoutExercise) {
    if (!finished) return
    // las series ya hechas hoy también cuentan: el segundo 80 kg seguido no es otro récord
    const c = celebrateSet(set, set.previous, exerciseBests([...finished, w!], (x) => sameVariant(x, ex)))
    if (!c) return
    setCheer({ ...c, id: Date.now() })
    if (c.kind === 'pr') void confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 }, disableForReducedMotion: true })
  }

  async function changeGrip(idx: number, grip: Grip | null) {
    setMenu(null)
    if (!w || (w.exercises[idx].grip ?? null) === grip) return
    const block = await regripExercise(w, idx, grip)
    update((cur) => ({ ...cur, exercises: cur.exercises.map((e) => (e.id === block.id ? { ...e, grip, coach: block.coach, sets: e.sets.map((s, k) => ({ ...s, previous: block.sets[k]?.previous ?? s.previous, target: block.sets[k]?.target ?? null })) } : e)) }))
  }

  async function finish() {
    const current = w!
    closed.current = true // evita que el efecto de guardado vuelva a escribirlo como "activo"
    const done = await finishWorkout(current)
    setRest(null)
    if (done.routineId) {
      const routine = await db.routines.get(done.routineId)
      if (routine && routineDiffers(routine, done)) {
        setMenu({ kind: 'routine-update', done, routineId: routine.id })
        return
      }
    } else if (done.exercises.length > 0) {
      setRoutineName(done.name)
      setMenu({ kind: 'save-routine', done })
      return
    }
    navigate(`/history/${done.id}?resumen=1`, { replace: true })
  }

  const completed = workoutSetCount(w)
  const pending = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.completed).length, 0)
  const menuEx = menu && 'exIdx' in menu ? w.exercises[menu.exIdx] : undefined

  return (
    <div className={rest ? 'pb-28' : 'pb-8'}>
      {dialog}
      {cheer && (
        <div
          key={cheer.id}
          role="status"
          className={`pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] z-50 mx-auto w-fit rounded-full px-4 py-2 text-sm font-semibold shadow-lg animate-[cheer_2.5s_ease-out_forwards] ${
            cheer.kind === 'pr' ? 'bg-amber-400 text-amber-950' : 'bg-done text-white'
          }`}
        >
          {cheer.text}
        </div>
      )}
      <Header
        title={
          <input
            className="w-full bg-transparent text-center font-semibold outline-none"
            value={w.name}
            onChange={(e) => update((w) => ({ ...w, name: e.target.value }))}
          />
        }
        left={
          <button className="text-muted" onClick={() => navigate('/')}>
            ‹ Salir
          </button>
        }
        right={
          <Button className="bg-done py-1.5 shadow-done/30 active:bg-done" onClick={() => setMenu({ kind: 'finish' })}>
            Terminar
          </Button>
        }
      />

      <div className="mx-4 mt-4 grid grid-cols-2 divide-x divide-line rounded-2xl bg-card py-3 text-center shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-line/60">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wide text-faint">Duración</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums text-accent">{formatClock((now - w.startedAt) / 1000)}</div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wide text-faint">Series</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums">
            {completed}
            <span className="text-faint">/{completed + pending}</span>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {w.exercises.length === 0 && <Empty>Añade ejercicios para empezar.</Empty>}

        {w.exercises.map((ex, i) => {
          let n = 0
          const pos = ssPos[i]
          return (
            <Card
              key={ex.id}
              className={`overflow-hidden pb-3 pt-3 ${pos ? 'border-l-4 border-violet-400' : ''} ${pos === 'middle' || pos === 'last' ? '!mt-1.5' : ''}`}
            >
              {pos === 'first' && (
                <p className="mb-2 px-4 text-[11px] font-bold uppercase tracking-wide text-violet-600">Superserie · descansa al final de la vuelta</p>
              )}
              <div className="flex items-center gap-3 px-4">
                <ExerciseThumb exercise={exMap.get(ex.exerciseId)} size="md" />
                <h3 className="flex-1 text-[17px] font-bold tracking-tight">{variantName(exMap.get(ex.exerciseId)?.name ?? 'Ejercicio borrado', ex.grip)}</h3>
                <button className="px-2 text-xl leading-none text-muted" onClick={() => setMenu({ kind: 'exercise', exIdx: i })} aria-label="Opciones">
                  ⋯
                </button>
              </div>
              {ex.coach && <CoachPill hint={ex.coach} />}
              <input
                className="mx-4 mt-0.5 w-[calc(100%-2rem)] bg-transparent text-sm text-ink-2 outline-none placeholder:text-faint"
                placeholder="Añadir notas…"
                value={ex.notes}
                onChange={(e) => updateEx(i, (x) => ({ ...x, notes: e.target.value }))}
              />
              <button className="mx-4 mt-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent" onClick={() => setMenu({ kind: 'rest', exIdx: i })}>
                ⏱ Descanso: {ex.restSeconds ? formatClock(ex.restSeconds) : 'desactivado'}
              </button>
              {gripsFor(exMap.get(ex.exerciseId)).length > 0 && (
                <button
                  className="ml-[-0.5rem] mt-1.5 rounded-full bg-field px-2.5 py-1 text-xs font-semibold text-ink-2"
                  onClick={() => setMenu({ kind: 'grip', exIdx: i })}
                >
                  Agarre: {ex.grip ? GRIP_LABEL[ex.grip].toLowerCase() : 'sin indicar'}
                </button>
              )}

              <div className={`${SET_GRID} mt-3 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-faint`}>
                <div className="text-center">Serie</div>
                <div className="text-center">Anterior</div>
                <div className="text-center">kg</div>
                <div className="text-center">Reps</div>
                <div className="text-center">✓</div>
              </div>
              {ex.sets.map((s, k) => {
                if (s.type !== 'warmup') n++
                return (
                  <SetRow
                    key={s.id}
                    set={s}
                    label={n}
                    trackRir={settings?.trackRir ?? true}
                    onChange={(patch) => updateSet(i, k, patch)}
                    onToggle={() => toggleSet(i, k)}
                    onLabelClick={() => setMenu({ kind: 'set', exIdx: i, setIdx: k })}
                  />
                )
              })}
              <div className="px-3 pt-2">
                <Button variant="secondary" className="w-full !bg-field py-2 !ring-0" onClick={() => updateEx(i, (e) => ({ ...e, sets: [...e.sets, newSetFor(e)] }))}>
                  + Añadir serie
                </Button>
              </div>
            </Card>
          )
        })}

        <div className="space-y-2 pt-2">
          <Button className="w-full" onClick={() => setPicker({})}>
            + Añadir ejercicio
          </Button>
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              if (!(await ask({ title: '¿Descartar este entreno?', message: 'Se perderá lo apuntado.', confirmLabel: 'Descartar', danger: true }))) return
              closed.current = true
              setRest(null)
              await discardWorkout(w.id)
              navigate('/', { replace: true })
            }}
          >
            Descartar entreno
          </Button>
        </div>
      </div>

      <RestTimer rest={rest} onChange={setRest} />

      <ExercisePicker
        open={!!picker}
        single={picker?.replace !== undefined}
        onClose={() => setPicker(null)}
        onPick={async (ids) => {
          const blocks = await buildExercisesToAdd(w, ids)
          if (picker?.replace !== undefined) {
            const idx = picker.replace
            update((w) => ({ ...w, exercises: w.exercises.map((e, j) => (j === idx ? { ...blocks[0], restSeconds: e.restSeconds } : e)) }))
          } else {
            update((w) => ({ ...w, exercises: [...w.exercises, ...blocks] }))
          }
        }}
      />

      {/* Opciones de ejercicio */}
      <Sheet open={menu?.kind === 'exercise'} onClose={() => setMenu(null)} title={menuEx && exMap.get(menuEx.exerciseId)?.name}>
        {menu?.kind === 'exercise' && (
          <ActionList
            actions={[
              { label: 'Cambiar ejercicio', onClick: () => (setPicker({ replace: menu.exIdx }), setMenu(null)) },
              ...(menu.exIdx < w.exercises.length - 1
                ? [
                    {
                      label: linkedWithNext(w.exercises, menu.exIdx) ? 'Separar de la superserie' : 'Superserie con el siguiente',
                      onClick: () => (update((x) => ({ ...x, exercises: toggleSupersetWithNext(x.exercises, menu.exIdx) })), setMenu(null)),
                    },
                  ]
                : []),
              ...(exMap.get(menuEx?.exerciseId ?? '')?.equipment === 'Barra' ? [{ label: 'Calculadora de discos', onClick: () => setMenu({ kind: 'plates', exIdx: menu.exIdx }) }] : []),
              ...(canWarmup(menu.exIdx) ? [{ label: 'Añadir series de calentamiento', onClick: () => (addWarmup(menu.exIdx), setMenu(null)) }] : []),
              ...(menu.exIdx > 0
                ? [{ label: 'Mover arriba', onClick: () => (moveEx(menu.exIdx, -1), setMenu(null)) }]
                : []),
              ...(menu.exIdx < w.exercises.length - 1
                ? [{ label: 'Mover abajo', onClick: () => (moveEx(menu.exIdx, 1), setMenu(null)) }]
                : []),
              {
                label: 'Quitar ejercicio',
                danger: true,
                onClick: () => {
                  update((w) => ({ ...w, exercises: normalizeSupersets(w.exercises.filter((_, j) => j !== menu.exIdx)) }))
                  setMenu(null)
                },
              },
            ]}
          />
        )}
      </Sheet>

      {/* Tipo de serie / borrar */}
      <Sheet open={menu?.kind === 'set'} onClose={() => setMenu(null)} title="Tipo de serie">
        {menu?.kind === 'set' && (
          <ActionList
            actions={[
              ...(
                [
                  ['normal', 'Normal'],
                  ['warmup', 'C · Calentamiento'],
                  ['dropset', 'D · Drop set'],
                  ['failure', 'F · Al fallo'],
                ] as [SetType, string][]
              ).map(([type, label]) => ({
                label: (w.exercises[menu.exIdx]?.sets[menu.setIdx]?.type === type ? '✓ ' : '') + label,
                onClick: () => (updateSet(menu.exIdx, menu.setIdx, { type }), setMenu(null)),
              })),
              {
                label: 'Borrar serie',
                danger: true,
                onClick: () => {
                  updateEx(menu.exIdx, (e) => ({ ...e, sets: e.sets.filter((_, k) => k !== menu.setIdx) }))
                  setMenu(null)
                },
              },
            ]}
          />
        )}
      </Sheet>

      {/* Descanso */}
      <Sheet open={menu?.kind === 'rest'} onClose={() => setMenu(null)} title="Tiempo de descanso">
        {menu?.kind === 'rest' && (
          <div className="grid grid-cols-3 gap-2 p-4">
            {[0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map((s) => (
              <Button
                key={s}
                variant={menuEx?.restSeconds === s ? 'primary' : 'secondary'}
                onClick={() => (updateEx(menu.exIdx, (e) => ({ ...e, restSeconds: s })), setMenu(null))}
              >
                {s === 0 ? 'Off' : formatClock(s)}
              </Button>
            ))}
          </div>
        )}
      </Sheet>

      {/* Discos */}
      <Sheet open={menu?.kind === 'plates'} onClose={() => setMenu(null)} title="Calculadora de discos">
        {menu?.kind === 'plates' && menuEx && <PlateCalculator key={menu.exIdx} initialKg={nextWeight(menuEx)} />}
      </Sheet>

      {/* Agarre */}
      <Sheet open={menu?.kind === 'grip'} onClose={() => setMenu(null)} title="Agarre">
        {menu?.kind === 'grip' && menuEx && (
          <div className="p-4">
            <p className="mb-3 text-sm text-muted">Cada agarre lleva su propio historial, récords y progresión.</p>
            <div className="grid grid-cols-3 gap-2">
              {[null, ...gripsFor(exMap.get(menuEx.exerciseId))].map((g) => (
                <Button
                  key={g ?? 'none'}
                  variant={(menuEx.grip ?? null) === g ? 'primary' : 'secondary'}
                  onClick={() => void changeGrip(menu.exIdx, g)}
                >
                  {g ? GRIP_LABEL[g] : 'Sin indicar'}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Sheet>

      {/* Terminar */}
      <Sheet open={menu?.kind === 'finish'} onClose={() => setMenu(null)} title="¿Terminar entreno?">
        <div className="flex flex-col gap-2 p-4">
          {completed === 0 ? (
            <p className="text-sm text-muted">No has completado ninguna serie. Marca con ✓ las series hechas.</p>
          ) : (
            <>
              {pending > 0 && (
                <p className="mb-2 text-sm text-muted">
                  Hay {pending} serie{pending > 1 ? 's' : ''} sin marcar como hecha{pending > 1 ? 's' : ''}: no se guardarán.
                </p>
              )}
              <Button onClick={finish}>Guardar entreno</Button>
            </>
          )}
          <Button variant="secondary" onClick={() => setMenu(null)}>
            Seguir entrenando
          </Button>
        </div>
      </Sheet>

      {/* Actualizar rutina */}
      <Sheet open={menu?.kind === 'routine-update'} onClose={() => {}} title="¿Actualizar la rutina?">
        {menu?.kind === 'routine-update' && (
          <div className="flex flex-col gap-2 p-4">
            <p className="mb-2 text-sm text-muted">Has cambiado ejercicios o número de series respecto a la rutina.</p>
            <Button
              onClick={async () => {
                await updateRoutineFromWorkout(menu.routineId, menu.done)
                navigate(`/history/${menu.done.id}?resumen=1`, { replace: true })
              }}
            >
              Actualizar rutina
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/history/${menu.done.id}?resumen=1`, { replace: true })}>
              Mantener la rutina como estaba
            </Button>
          </div>
        )}
      </Sheet>

      {/* Guardar como rutina */}
      <Sheet open={menu?.kind === 'save-routine'} onClose={() => {}} title="¿Guardar como rutina?">
        {menu?.kind === 'save-routine' && (
          <div className="flex flex-col gap-2 p-4">
            <p className="text-sm text-muted">Así la próxima vez podrás repetirla con los pesos sugeridos.</p>
            <input
              className="rounded-lg border border-line-strong bg-field px-3 py-2.5 outline-none focus:border-accent"
              value={routineName}
              onChange={(e) => setRoutineName(e.target.value)}
            />
            <Button
              onClick={async () => {
                const r = await createRoutineFromWorkout(menu.done, routineName)
                await db.workouts.update(menu.done.id, { routineId: r.id })
                navigate(`/history/${menu.done.id}?resumen=1`, { replace: true })
              }}
            >
              Guardar rutina
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/history/${menu.done.id}?resumen=1`, { replace: true })}>
              No, gracias
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  )

  function moveEx(i: number, d: -1 | 1) {
    update((w) => {
      const list = [...w.exercises]
      const j = i + d
      if (j < 0 || j >= list.length) return w
      ;[list[i], list[j]] = [list[j], list[i]]
      return { ...w, exercises: normalizeSupersets(list) }
    })
  }
}
