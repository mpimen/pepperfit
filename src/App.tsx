import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { PhotosProvider } from './components/ExerciseThumb'
import { useActiveWorkout } from './db/hooks'
import ActiveWorkout from './pages/ActiveWorkout'
import Coach from './pages/Coach'
import ExerciseDetail from './pages/ExerciseDetail'
import Exercises from './pages/Exercises'
import History from './pages/History'
import RoutineEditor from './pages/RoutineEditor'
import Settings from './pages/Settings'
import WorkoutDetail from './pages/WorkoutDetail'
import WorkoutHome from './pages/WorkoutHome'

/** Banner fijo "Entreno en curso" cuando hay uno activo y no estás en su pantalla. */
function ActiveBanner() {
  const active = useActiveWorkout()
  if (!active) return null
  return (
    <Link
      to="/workout"
      className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-lg items-center justify-between bg-accent px-4 py-2.5 text-sm font-semibold text-white"
    >
      <span className="truncate">▶ Entreno en curso: {active.name}</span>
      <span>Volver ›</span>
    </Link>
  )
}

function Shell() {
  const { pathname } = useLocation()
  const inWorkout = pathname === '/workout'
  const fullScreen = inWorkout || pathname.startsWith('/routines/')
  return (
    <div className={`mx-auto min-h-full max-w-lg ${fullScreen ? '' : 'pb-32'}`}>
      <Routes>
        <Route path="/" element={<WorkoutHome />} />
        <Route path="/workout" element={<ActiveWorkout />} />
        <Route path="/routines/:id" element={<RoutineEditor />} />
        <Route path="/history" element={<History />} />
        <Route path="/history/:id" element={<WorkoutDetail />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/exercises/:id" element={<ExerciseDetail />} />
        <Route path="/coach" element={<Coach />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<WorkoutHome />} />
      </Routes>
      {!fullScreen && (
        <>
          <ActiveBanner />
          <BottomNav />
        </>
      )}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <PhotosProvider>
        <Shell />
      </PhotosProvider>
    </HashRouter>
  )
}
