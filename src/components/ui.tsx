import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

export function Header({ title, left, right }: { title: ReactNode; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="safe-top sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-2 px-3">
        <div className="flex min-w-16 justify-start">{left}</div>
        <h1 className="flex-1 truncate text-center text-[17px] font-bold tracking-tight">{title}</h1>
        <div className="flex min-w-16 justify-end">{right}</div>
      </div>
    </header>
  )
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white shadow-sm shadow-accent/30 active:bg-accent-strong',
  secondary: 'bg-card text-ink ring-1 ring-line active:bg-field',
  ghost: 'text-accent active:bg-field',
  danger: 'bg-red-50 text-red-600 active:bg-red-100',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`rounded-xl px-4 py-3 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-card shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-line/60 ${className}`}>{children}</div>
}

/** Hoja inferior modal (estilo móvil). */
export function Sheet({
  open,
  onClose,
  title,
  children,
  full = false,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  full?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className={`safe-bottom flex w-full max-w-lg flex-col rounded-t-3xl bg-card shadow-2xl ${full ? 'h-[92dvh]' : 'max-h-[85dvh]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-base font-semibold">{title}</h2>
            <button className="text-muted" onClick={onClose} aria-label="Cerrar">
              ✕
            </button>
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

export function ActionList({ actions }: { actions: { label: string; onClick: () => void; danger?: boolean }[] }) {
  return (
    <div className="flex flex-col p-2">
      {actions.map((a) => (
        <button
          key={a.label}
          className={`rounded-xl px-4 py-3.5 text-left text-base font-medium active:bg-field ${a.danger ? 'text-red-600' : ''}`}
          onClick={a.onClick}
        >
          {a.label}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-6 py-12 text-center text-sm text-faint">{children}</div>
}

export function Spinner() {
  return <div className="p-10 text-center text-faint">Cargando…</div>
}
