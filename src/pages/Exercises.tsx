import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useExercises } from '../db/hooks'
import { ExerciseForm } from '../components/ExerciseForm'
import { ExerciseList } from '../components/ExerciseList'
import { Header, Spinner } from '../components/ui'

export default function Exercises() {
  const exercises = useExercises()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex h-[calc(100dvh-4.5rem)] flex-col">
      <Header
        large
        title="Ejercicios"
        right={
          <button className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => setCreating(true)}>
            + Crear
          </button>
        }
      />
      {exercises ? <ExerciseList exercises={exercises} onSelect={(e) => navigate(`/exercises/${e.id}`)} /> : <Spinner />}
      <ExerciseForm open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
