import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

/**
 * Cabecera fija. `large`: título grande a la izquierda (pantallas principales de las pestañas, como en iOS);
 * sin él, título centrado con botones a los lados (pantallas de detalle).
 */
export function Header({ title, left, right, large = false }: { title: ReactNode; left?: ReactNode; right?: ReactNode; large?: boolean }) {
  if (large)
    return (
      <header className="safe-top sticky top-0 z-20 bg-bg/85 backdrop-blur-md">
        <div className="flex h-16 items-end justify-between gap-2 px-4 pb-1.5">
          <h1 className="truncate text-[30px] font-extrabold leading-none tracking-[-0.03em]">{title}</h1>
          {right && <div className="flex shrink-0 items-center">{right}</div>}
        </div>
      </header>
    )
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
  primary: 'bg-accent text-white shadow-[0_6px_16px_-6px_var(--color-accent)] active:bg-accent-strong',
  secondary: 'bg-card text-ink ring-1 ring-line active:bg-field',
  ghost: 'text-accent active:bg-field',
  danger: 'bg-bad-soft text-bad active:opacity-80',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`rounded-xl px-4 py-3 text-[15px] font-bold transition active:scale-[0.98] disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-card shadow-[0_1px_2px_rgb(15_23_42/0.05)] ring-1 ring-line dark:shadow-none ${className}`}>{children}</div>
}

/** Tarjeta destacada "placa de hierro": grafito con textura y franja de acento a la izquierda. */
export function IronCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`iron-plate relative overflow-hidden rounded-[20px] shadow-[0_10px_24px_-14px_rgb(0_0_0/0.6)] ring-1 ring-black/5 dark:ring-white/5 ${className}`}>
      <span className="absolute inset-y-4 left-0 w-1 rounded-r bg-accent" aria-hidden />
      {children}
    </div>
  )
}

/** Cifra destacada con su etiqueta (Duración, Volumen…). */
export function Stat({ label, value, className = '' }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-0.5 text-xl font-extrabold leading-tight tracking-tight tabular-nums">{value}</div>
    </div>
  )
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim backdrop-blur-[2px]" onClick={onClose}>
      <div
        className={`safe-bottom flex w-full max-w-lg flex-col rounded-t-3xl bg-card shadow-2xl ${full ? 'h-[92dvh]' : 'max-h-[85dvh]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line-strong" aria-hidden />
        {title && (
          <div className="flex items-center justify-between border-b border-line px-4 pb-3 pt-2">
            <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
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
          className={`rounded-xl px-4 py-3.5 text-left text-base font-medium active:bg-field ${a.danger ? 'text-bad' : ''}`}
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

/** Control segmentado (Sistema/Claro/Oscuro, Hombre/Mujer…). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[]
  value: T | null
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="flex shrink-0 rounded-lg bg-field p-0.5 text-sm font-semibold" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          className={`rounded-md px-3 py-1 transition ${value === o.value ? 'bg-card text-ink shadow-sm ring-1 ring-line' : 'text-muted'}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
