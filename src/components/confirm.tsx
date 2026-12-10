import { useCallback, useState, type ReactNode } from 'react'
import { Button } from './ui'

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  danger?: boolean
  /** solo informa: un único botón y siempre resuelve true */
  info?: boolean
}

interface Pending {
  opts: ConfirmOptions
  resolve: (ok: boolean) => void
}

/**
 * Sustituye a window.confirm/alert, poco fiables en iOS (Safari los silencia y en apps
 * instaladas a veces no aparecen). Uso: `const [ask, dialog] = useConfirm()`,
 * renderizar `{dialog}` y `if (!(await ask({ title: '…' }))) return`.
 */
export function useConfirm(): readonly [(opts: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [pending, setPending] = useState<Pending | null>(null)
  const ask = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ opts, resolve })), [])

  const close = (ok: boolean) => {
    pending?.resolve(ok)
    setPending(null)
  }

  const dialog = pending && (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px]" onClick={() => close(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={pending.opts.title}
        className="safe-bottom w-full max-w-lg space-y-4 rounded-t-3xl bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h2 className="text-lg font-bold tracking-tight">{pending.opts.title}</h2>
          {pending.opts.message && <p className="mt-1 text-sm text-muted">{pending.opts.message}</p>}
        </div>
        <div className="flex gap-2">
          {!pending.opts.info && (
            <Button variant="secondary" className="flex-1" onClick={() => close(false)}>
              Cancelar
            </Button>
          )}
          <Button
            variant={pending.opts.danger ? 'danger' : 'primary'}
            className="flex-1"
            onClick={() => close(true)}
          >
            {pending.opts.confirmLabel ?? (pending.opts.info ? 'Entendido' : 'Aceptar')}
          </Button>
        </div>
      </div>
    </div>
  )

  return [ask, dialog] as const
}
