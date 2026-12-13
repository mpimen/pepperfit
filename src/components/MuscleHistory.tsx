import { useMemo } from 'react'
import { REGIONS, exerciseRegions, exerciseProfile, type Region, type TrackedMuscle } from '../coach/muscles'
import { weeklyMuscleHistory } from '../coach/rating'
import type { Exercise, Workout } from '../db/types'
import { weekStart } from '../lib/calendar'
import { workoutExerciseName } from '../lib/format'
import { variantName } from '../lib/variant'
import { Sheet } from './ui'
import { WeekBars } from './WeekBars'

/** Colores de las partes de un músculo, en el orden de `REGIONS` (tokens del tema). */
const PART_COLORS = ['var(--color-accent)', 'var(--color-level-info)', 'var(--color-level-warn)']
const WEEKS = 8

const short = (r: Region) => r.replace(/^(Pecho|Deltoide|Tríceps|Bíceps|Glúteo) /, '')
const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

/** Hoja con las series de un músculo en las últimas semanas, por partes, y qué ejercicios lo trabajaron esta semana. */
export function MuscleHistorySheet({
  muscle,
  onClose,
  finished,
  exMap,
  range,
  now,
  highlight,
}: {
  muscle: TrackedMuscle | null
  onClose: () => void
  finished: Workout[]
  exMap: Map<string, Exercise>
  range?: [number, number]
  now: number
  /** lunes de la semana que valora el Entrenador (se marca en la gráfica) */
  highlight?: number | null
}) {
  const parts: readonly Region[] = muscle ? ((REGIONS as Partial<Record<TrackedMuscle, readonly Region[]>>)[muscle] ?? []) : []
  const history = useMemo(() => (muscle ? weeklyMuscleHistory(finished, exMap, muscle, WEEKS, now) : []), [muscle, finished, exMap, now])
  const contributors = useMemo(() => {
    if (!muscle) return []
    const from = weekStart(now)
    const by = new Map<string, { name: string; sets: number; regions: Partial<Record<Region, number>> }>()
    for (const w of finished) {
      if (w.startedAt < from) continue
      for (const e of w.exercises) {
        const n = e.sets.filter((s) => s.completed && s.type !== 'warmup' && (s.reps ?? 0) > 0).length
        const weight = exerciseProfile(exMap.get(e.exerciseId), e.exerciseId).muscles[muscle] ?? 0
        if (!n || !weight) continue
        const key = `${e.exerciseId}|${e.grip ?? ''}`
        const cur = by.get(key) ?? { name: variantName(workoutExerciseName(e, exMap), e.grip), sets: 0, regions: {} }
        cur.sets += n * weight
        const rw = exerciseRegions(exMap.get(e.exerciseId), e.exerciseId, e.grip)
        for (const r of parts) if (rw[r]) cur.regions[r] = (cur.regions[r] ?? 0) + rw[r]! * n
        by.set(key, cur)
      }
    }
    return [...by.values()].sort((a, b) => b.sets - a.sets)
  }, [muscle, finished, exMap, now, parts])

  const color = (r: Region) => PART_COLORS[parts.indexOf(r) % PART_COLORS.length]
  return (
    <Sheet open={!!muscle} onClose={onClose} title={muscle ? `${muscle} · últimas ${WEEKS} semanas` : undefined}>
      {muscle && (
        <div className="space-y-4 p-4">
          <WeekBars
            range={range}
            highlight={highlight ?? undefined}
            bars={history.map((h) => ({ from: h.from, total: h.sets, parts: parts.map((r) => ({ value: h.regions[r] ?? 0, color: color(r) })) }))}
            legend={
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                {parts.map((r) => (
                  <li key={r} className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color(r) }} aria-hidden />
                    {r}
                  </li>
                ))}
                {range && (
                  <li className="flex items-center gap-1">
                    <span className="h-2.5 w-4 rounded-sm bg-done/15 ring-1 ring-done/30" aria-hidden />
                    objetivo {range[0]}–{range[1]}
                  </li>
                )}
              </ul>
            }
          />
          <div>
            <h3 className="mb-2 text-sm font-bold">Esta semana lo han trabajado</h3>
            {contributors.length === 0 ? (
              <p className="text-sm text-faint">Nada todavía desde el lunes.</p>
            ) : (
              <ul className="space-y-2">
                {contributors.map((c) => (
                  <li key={c.name} className="rounded-xl bg-field px-3 py-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{c.name}</span>
                      <span className="shrink-0 tabular-nums text-muted">{fmt(c.sets)} series</span>
                    </div>
                    {parts.length > 0 && (
                      <div className="mt-0.5 text-xs text-muted">
                        {parts
                          .filter((r) => c.regions[r])
                          .map((r) => `${short(r)} ${fmt(c.regions[r]!)}`)
                          .join(' · ')}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-faint">El reparto por partes depende del ejercicio y del agarre; es orientativo y no cuenta en los criterios.</p>
          </div>
        </div>
      )}
    </Sheet>
  )
}
