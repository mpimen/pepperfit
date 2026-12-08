import { useState } from 'react'
import { useExercises } from '../db/hooks'
import { ExerciseForm } from './ExerciseForm'
import { ExerciseList } from './ExerciseList'
import { Button, Sheet, Spinner } from './ui'

/** Selector multi-ejercicio. Devuelve los ids en el orden en que se marcaron. */
export function ExercisePicker({
  open,
  onClose,
  onPick,
  single = false,
}: {
  open: boolean
  onClose: () => void
  onPick: (ids: string[]) => void
  single?: boolean
}) {
  const exercises = useExercises()
  const [selected, setSelected] = useState<string[]>([])
  const [creating, setCreating] = useState(false)

  function close() {
    setSelected([])
    onClose()
  }

  function toggle(id: string) {
    if (single) {
      onPick([id])
      close()
      return
    }
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  return (
    <>
      <Sheet open={open && !creating} onClose={close} title={single ? 'Cambiar ejercicio' : 'Añadir ejercicios'} full>
        {exercises ? <ExerciseList exercises={exercises} selected={new Set(selected)} onSelect={(e) => toggle(e.id)} /> : <Spinner />}
        <div className="flex gap-2 border-t border-line p-3">
          <Button variant="secondary" onClick={() => setCreating(true)}>
            Crear
          </Button>
          {!single && (
            <Button
              className="flex-1"
              disabled={selected.length === 0}
              onClick={() => {
                onPick(selected)
                close()
              }}
            >
              Añadir {selected.length > 0 ? `(${selected.length})` : ''}
            </Button>
          )}
        </div>
      </Sheet>
      <ExerciseForm
        open={open && creating}
        onClose={() => setCreating(false)}
        onSaved={(ex) => (single ? toggle(ex.id) : setSelected((s) => [...s, ex.id]))}
      />
    </>
  )
}
