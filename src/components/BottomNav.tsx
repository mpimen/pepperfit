import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Entrenar', icon: 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12' },
  { to: '/history', label: 'Historial', icon: 'M12 7v5l3 3M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z' },
  { to: '/coach', label: 'Entrenador', icon: 'M3 17l6-6 4 4 8-8M15 7h6v6' },
  { to: '/exercises', label: 'Ejercicios', icon: 'M4 6h16M4 12h16M4 18h10' },
  { to: '/settings', label: 'Ajustes', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z' },
]

export function BottomNav() {
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === '/'}
            className={({ isActive }) =>
              `group flex flex-1 flex-col items-center gap-0.5 pt-1.5 pb-1.5 text-[11px] font-semibold ${isActive ? 'text-accent' : 'text-faint'}`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-accent-soft' : ''}`}>
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={isActive ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={t.icon} />
                  </svg>
                </span>
                {t.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
