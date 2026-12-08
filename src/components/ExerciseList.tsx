import { useMemo, useState } from 'react'
import { MUSCLE_GROUPS, type Exercise } from '../db/types'

function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Buscador + filtro por músculo + lista. Reutilizado en el selector y en la pestaña Ejercicios. */
export function ExerciseList({
  exercises,
  selected,
  onSelect,
}: {
  exercises: Exercise[]
  selected?: Set<string>
  onSelect: (ex: Exercise) => void
}) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const nq = normalize(q.trim())
    return exercises.filter((e) => (!muscle || e.muscleGroup === muscle) && (!nq || normalize(e.name).includes(nq)))
  }, [exercises, q, muscle])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-line p-3">
        <input
          className="w-full rounded-lg border border-line-strong bg-field px-3 py-2 outline-none focus:border-accent"
          placeholder="Buscar ejercicio"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
          {[null, ...MUSCLE_GROUPS].map((m) => (
            <button
              key={m ?? 'all'}
              onClick={() => setMuscle(m)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs ${muscle === m ? 'bg-accent text-white' : 'bg-field text-ink-2'}`}
            >
              {m ?? 'Todos'}
            </button>
          ))}
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto">
        {filtered.map((e) => {
          const isSel = selected?.has(e.id)
          return (
            <li key={e.id}>
              <button
                className={`flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left active:bg-field ${isSel ? 'bg-accent/10' : ''}`}
                onClick={() => onSelect(e)}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-field text-sm font-bold text-ink-2">
                  {e.name[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{e.name}</div>
                  <div className="text-xs text-faint">
                    {e.muscleGroup} · {e.equipment}
                    {e.isCustom && ' · Propio'}
                  </div>
                </div>
                {isSel && <span className="text-accent">✓</span>}
              </button>
            </li>
          )
        })}
        {filtered.length === 0 && <li className="p-6 text-center text-sm text-faint">Sin resultados</li>}
      </ul>
    </div>
  )
}
