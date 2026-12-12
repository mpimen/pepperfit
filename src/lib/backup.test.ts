import { afterEach, describe, expect, it, vi } from 'vitest'
import { backupLabel, deliverBackup, needsBackupReminder } from './backup'

const DAY = 24 * 60 * 60 * 1000
const now = 1_800_000_000_000

describe('recordatorio de copia de seguridad', () => {
  it('no avisa con pocos entrenos', () => {
    expect(needsBackupReminder(4, null, now)).toBe(false)
  })
  it('avisa si hay entrenos y nunca se ha hecho copia', () => {
    expect(needsBackupReminder(5, null, now)).toBe(true)
  })
  it('no avisa con una copia reciente y sí con una antigua', () => {
    expect(needsBackupReminder(20, now - 10 * DAY, now)).toBe(false)
    expect(needsBackupReminder(20, now - 30 * DAY, now)).toBe(true)
  })
  it('texto de la última copia', () => {
    expect(backupLabel(null, now)).toBe('Aún no has hecho ninguna copia')
    expect(backupLabel(now, now)).toBe('Última copia: hoy')
    expect(backupLabel(now - DAY, now)).toBe('Última copia: hace 1 día')
    expect(backupLabel(now - 3 * DAY, now)).toBe('Última copia: hace 3 días')
  })
})

describe('entrega de la copia', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('usa el menú de compartir si está disponible', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { canShare: () => true, share })
    expect(await deliverBackup('{}', 'x.json')).toBe('shared')
    expect(share).toHaveBeenCalledOnce()
  })

  it('si cancelas el menú no cuenta como copia hecha', async () => {
    vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('cancel', 'AbortError')) })
    expect(await deliverBackup('{}', 'x.json')).toBe('cancelled')
  })

  it('si compartir falla o no existe, se descarga', async () => {
    const click = vi.fn()
    vi.stubGlobal('document', { createElement: () => ({ click }) })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('no gesture', 'NotAllowedError')) })
    expect(await deliverBackup('{}', 'x.json')).toBe('downloaded')
    vi.stubGlobal('navigator', {})
    expect(await deliverBackup('{}', 'x.json')).toBe('downloaded')
    expect(click).toHaveBeenCalledTimes(2)
  })
})
