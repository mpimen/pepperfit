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

export interface PromptOptions extends Omit<ConfirmOptions, 'info' | 'danger'> {
  defaultValue?: string
  placeholder?: string
}

interface Pending {
  opts: ConfirmOptions & { input?: boolean; placeholder?: string }
  /** texto escrito (null = cancelado); en las confirmaciones solo importa si es null */
  resolve: (value: string | null) => void
}

/**
 * Sustituye a window.confirm/alert, poco fiables en iOS (Safari los silencia y en apps
 * instaladas a veces no aparecen). Uso: `const [ask, dialog] = useConfirm()`,
 * renderizar `{dialog}` y `if (!(await ask({ title: '…' }))) return`.
 * El tercer elemento sustituye a window.prompt: `const name = await askText({ title: '…' })` (null = cancelado).
 */
export function useConfirm(): readonly [
  (opts: ConfirmOptions) => Promise<boolean>,
  ReactNode,
  (opts: PromptOptions) => Promise<string | null>,
] {
  const [pending, setPending] = useState<Pending | null>(null)
  const [text, setText] = useState('')
  const ask = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ opts, resolve: (v) => resolve(v !== null) })),
    [],
  )
  const askText = useCallback(
    ({ defaultValue = '', ...opts }: PromptOptions) =>
      new Promise<string | null>((resolve) => {
        setText(defaultValue)
        setPending({ opts: { ...opts, input: true }, resolve })
      }),
    [],
  )

  const close = (ok: boolean) => {
    if (ok && pending?.opts.input && !text.trim()) return
    pending?.resolve(ok ? text.trim() : null)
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
        {pending.opts.input && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              close(true)
            }}
          >
            <input
              autoFocus
              aria-label={pending.opts.title}
              className="w-full rounded-xl bg-field px-3 py-3 text-[16px] outline-none ring-accent/40 focus:ring-2"
              value={text}
              placeholder={pending.opts.placeholder}
              enterKeyHint="done"
              onChange={(e) => setText(e.target.value)}
            />
          </form>
        )}
        <div className="flex gap-2">
          {!pending.opts.info && (
            <Button variant="secondary" className="flex-1" onClick={() => close(false)}>
              Cancelar
            </Button>
          )}
          <Button
            variant={pending.opts.danger ? 'danger' : 'primary'}
            className="flex-1"
            disabled={pending.opts.input && !text.trim()}
            onClick={() => close(true)}
          >
            {pending.opts.confirmLabel ?? (pending.opts.info ? 'Entendido' : 'Aceptar')}
          </Button>
        </div>
      </div>
    </div>
  )

  return [ask, dialog, askText] as const
}
