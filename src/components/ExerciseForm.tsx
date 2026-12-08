import { useState } from 'react'
import { EQUIPMENT, MUSCLE_GROUPS, type Equipment, type Exercise, type MuscleGroup } from '../db/types'
import { createExercise, updateExercise } from '../db/repo'
import { Button, Sheet } from './ui'

export function ExerciseForm({
  open,
  onClose,
  existing,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  existing?: Exercise
  onSaved?: (ex: Exercise) => void
}) {
  const [name, setName] = useState(existing?.name ?? '')
  const [muscleGroup, setMuscle] = useState<MuscleGroup>(existing?.muscleGroup ?? 'Pecho')
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'Barra')

  async function save() {
    if (!name.trim()) return
    if (existing) {
      await updateExercise(existing.id, { name: name.trim(), muscleGroup, equipment })
      onSaved?.({ ...existing, name: name.trim(), muscleGroup, equipment })
    } else {
      const ex = await createExercise({ name, muscleGroup, equipment })
      onSaved?.(ex)
      setName('')
    }
    onClose()
  }

  const field = 'w-full rounded-lg border border-line-strong bg-field px-3 py-2.5 outline-none focus:border-accent'
  return (
    <Sheet open={open} onClose={onClose} title={existing ? 'Editar ejercicio' : 'Nuevo ejercicio'}>
      <div className="flex flex-col gap-4 p-4">
        <label className="flex flex-col gap-1 text-sm text-muted">
          Nombre
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Ej. Press Arnold" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Grupo muscular
          <select className={field} value={muscleGroup} onChange={(e) => setMuscle(e.target.value as MuscleGroup)}>
            {MUSCLE_GROUPS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          Material
          <select className={field} value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
            {EQUIPMENT.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <Button onClick={save} disabled={!name.trim()}>
          Guardar
        </Button>
      </div>
    </Sheet>
  )
}
