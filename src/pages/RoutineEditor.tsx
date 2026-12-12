import { Fragment, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { db } from '../db/schema'
import { useExerciseMap, useSettings } from '../db/hooks'
import { incrementFor, newRoutineExercise, saveRoutine } from '../db/repo'
import type { Exercise, Goal, Routine, RoutineExercise } from '../db/types'
import { uid } from '../lib/id'
import { formatKg, parseNumber } from '../lib/format'
import { ExercisePicker } from '../components/ExercisePicker'
import { Button, Card, Empty, Header, Spinner } from '../components/ui'
import { rateRoutine } from '../coach/rating'
import { VerdictChip } from '../components/coach'
import { GRIP_LABEL, gripsFor } from '../lib/variant'
import type { Grip } from '../db/types'
import { ExerciseThumb } from '../components/ExerciseThumb'
import { normalizeSupersets, supersetPositions, toggleSupersetWithNext } from '../lib/superset'

export default function RoutineEditor() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const exMap = useExerciseMap()
  const settings = useSettings()
  const [routine, setRoutine] = useState<Routine | null>(null)
  const [picker, setPicker] = useState<{ replace?: number } | null>(null)

  useEffect(() => {
    if (isNew) {
      setRoutine({ id: uid(), name: '', notes: '', exercises: [], createdAt: 0, updatedAt: 0 })
    } else {
      db.routines.get(id).then((r) => (r ? setRoutine(r) : navigate('/', { replace: true })))
    }
  }, [id, isNew, navigate])

  if (!routine || !exMap || !settings) return <Spinner />
  const ssPos = supersetPositions(routine.exercises)
  const linked = (i: number) => !!routine.exercises[i].supersetId && routine.exercises[i].supersetId === routine.exercises[i + 1]?.supersetId

  const setEx = (i: number, patch: Partial<RoutineExercise>) =>
    setRoutine({ ...routine, exercises: routine.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)) })

  const move = (i: number, d: -1 | 1) => {
    const list = [...routine.exercises]
    const j = i + d
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    setRoutine({ ...routine, exercises: normalizeSupersets(list) })
  }

  async function save() {
    await saveRoutine({ ...routine!, createdAt: isNew ? undefined : routine!.createdAt })
    navigate('/')
  }

  const num = 'w-14 rounded-md border border-line-strong bg-field px-2 py-1.5 text-center outline-none focus:border-accent'

  return (
    <>
      <Header
        title={isNew ? 'Nueva rutina' : 'Editar rutina'}
        left={
          <button className="text-muted" onClick={() => navigate(-1)}>
            Cancelar
          </button>
        }
        right={
          <button className="font-semibold text-accent" onClick={save}>
            Guardar
          </button>
        }
      />
      <div className="space-y-4 p-4">
        <input
          className="w-full border-b border-line-strong bg-transparent py-2 text-xl font-semibold outline-none focus:border-accent"
          placeholder="Nombre de la rutina"
          value={routine.name}
          onChange={(e) => setRoutine({ ...routine, name: e.target.value })}
          autoFocus={isNew}
        />

        {routine.exercises.length === 0 && <Empty>Añade los ejercicios de esta rutina.</Empty>}

        {routine.exercises.map((re, i) => (
          <Fragment key={re.id}>
          <Card className={`p-3 ${ssPos[i] ? 'border-l-4 border-violet-400' : ''} ${ssPos[i] === 'middle' || ssPos[i] === 'last' ? '!mt-0' : ''}`}>
            <div className="flex items-center gap-2">
              <ExerciseThumb exercise={exMap.get(re.exerciseId)} />
              <div className="flex-1 font-semibold text-accent">{exMap.get(re.exerciseId)?.name ?? 'Ejercicio borrado'}</div>
              <button className="px-1.5 text-muted disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                ↑
              </button>
              <button className="px-1.5 text-muted disabled:opacity-30" disabled={i === routine.exercises.length - 1} onClick={() => move(i, 1)} aria-label="Bajar">
                ↓
              </button>
              <button className="px-1.5 text-muted" onClick={() => setPicker({ replace: i })} aria-label="Cambiar">
                ⇄
              </button>
              <button
                className="px-1.5 text-red-600"
                onClick={() => setRoutine({ ...routine, exercises: normalizeSupersets(routine.exercises.filter((_, j) => j !== i)) })}
                aria-label="Quitar"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              <label className="flex items-center gap-2">
                Series
                <input
                  className={num}
                  inputMode="numeric"
                  value={re.sets}
                  onChange={(e) => setEx(i, { sets: Math.min(20, Math.max(1, Math.round(parseNumber(e.target.value) ?? 1))) })}
                />
              </label>
              <label className="flex items-center gap-2">
                Reps
                <input
                  className={num}
                  inputMode="numeric"
                  placeholder="min"
                  value={re.repsMin ?? ''}
                  onChange={(e) => setEx(i, { repsMin: parseNumber(e.target.value) })}
                />
                –
                <input
                  className={num}
                  inputMode="numeric"
                  placeholder="max"
                  value={re.repsMax ?? ''}
                  onChange={(e) => setEx(i, { repsMax: parseNumber(e.target.value) })}
                />
              </label>
              <label className="flex items-center gap-2">
                Subir
                <input
                  className={num}
                  inputMode="decimal"
                  placeholder={formatKg(incrementFor(exMap.get(re.exerciseId), re.exerciseId) ?? 0) || '–'}
                  value={re.incrementKg ?? ''}
                  onChange={(e) => setEx(i, { incrementKg: parseNumber(e.target.value) })}
                />
                kg
              </label>
              {gripsFor(exMap.get(re.exerciseId)).length > 0 && (
                <label className="flex items-center gap-2">
                  Agarre
                  <select
                    className="rounded-md border border-line-strong bg-field px-2 py-1.5"
                    value={re.grip ?? ''}
                    onChange={(e) => setEx(i, { grip: (e.target.value || null) as Grip | null })}
                  >
                    <option value="">Sin indicar</option>
                    {gripsFor(exMap.get(re.exerciseId)).map((g) => (
                      <option key={g} value={g}>
                        {GRIP_LABEL[g]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex items-center gap-2">
                Descanso
                <select
                  className="rounded-md border border-line-strong bg-field px-2 py-1.5"
                  value={re.restSeconds}
                  onChange={(e) => setEx(i, { restSeconds: Number(e.target.value) })}
                >
                  {[0, 30, 45, 60, 90, 120, 150, 180, 240, 300].map((s) => (
                    <option key={s} value={s}>
                      {s === 0 ? 'Sin descanso' : s < 60 ? `${s}s` : `${Math.floor(s / 60)}min${s % 60 ? ` ${s % 60}s` : ''}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <input
              className="mt-3 w-full rounded-md bg-field px-2 py-1.5 text-sm outline-none placeholder:text-faint"
              placeholder="Notas (opcional)"
              value={re.notes}
              onChange={(e) => setEx(i, { notes: e.target.value })}
            />
          </Card>
          {i < routine.exercises.length - 1 && (
            <div className="!mt-0 flex justify-center">
              <button
                className={`my-1 rounded-full px-3 py-0.5 text-xs font-semibold ${linked(i) ? 'bg-violet-100 text-violet-700' : 'text-faint'}`}
                onClick={() => setRoutine({ ...routine, exercises: toggleSupersetWithNext(routine.exercises, i) })}
              >
                {linked(i) ? '⛓ Superserie · separar' : '+ Superserie con el siguiente'}
              </button>
            </div>
          )}
          </Fragment>
        ))}

        <Button className="w-full" variant="secondary" onClick={() => setPicker({})}>
          + Añadir ejercicios
        </Button>

        {routine.exercises.length > 0 && <RatingPreview routine={routine} exMap={exMap} goal={settings.goal} />}
      </div>

      <ExercisePicker
        open={!!picker}
        single={picker?.replace !== undefined}
        onClose={() => setPicker(null)}
        onPick={(ids) => {
          if (picker?.replace !== undefined) {
            setEx(picker.replace, { exerciseId: ids[0] })
          } else {
            setRoutine({ ...routine, exercises: [...routine.exercises, ...ids.map((x) => newRoutineExercise(x, settings.defaultRestSeconds))] })
          }
        }}
      />
    </>
  )
}

/** Nota en vivo mientras editas; el detalle completo está en Entrenador → Rutinas. */
function RatingPreview({ routine, exMap, goal }: { routine: Routine; exMap: Map<string, Exercise>; goal: Goal }) {
  const r = rateRoutine(routine, exMap, goal)
  const issues = r.findings.filter((f) => f.level === 'bad' || f.level === 'warn').slice(0, 3)
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">Criterios del entrenador</h3>
        <VerdictChip verdict={r.verdict} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {r.totalSets} series · ~{r.minutes} min
      </p>
      {issues.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm text-ink-2">
          {issues.map((f, i) => (
            <li key={i}>
              <span className={f.level === 'bad' ? 'text-red-700' : 'text-amber-700'}>{f.level === 'bad' ? '✕' : '!'}</span> {f.title}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-emerald-700">✓ Sin problemas destacables</p>
      )}
    </Card>
  )
}
