const DAY = 24 * 60 * 60 * 1000

export const BACKUP_MIN_WORKOUTS = 5
export const BACKUP_MAX_AGE_DAYS = 30

/** Días enteros desde la última copia, o null si nunca se ha hecho. */
export function daysSinceBackup(lastBackupAt: number | null, now = Date.now()): number | null {
  return lastBackupAt == null ? null : Math.max(0, Math.floor((now - lastBackupAt) / DAY))
}

/** Toca recordar la copia si ya hay entrenos que perder y la última copia es antigua (o no existe). */
export function needsBackupReminder(finishedWorkouts: number, lastBackupAt: number | null, now = Date.now()): boolean {
  if (finishedWorkouts < BACKUP_MIN_WORKOUTS) return false
  const days = daysSinceBackup(lastBackupAt, now)
  return days === null || days >= BACKUP_MAX_AGE_DAYS
}

export function backupLabel(lastBackupAt: number | null, now = Date.now()): string {
  const d = daysSinceBackup(lastBackupAt, now)
  if (d === null) return 'Aún no has hecho ninguna copia'
  if (d === 0) return 'Última copia: hoy'
  return `Última copia: hace ${d} ${d === 1 ? 'día' : 'días'}`
}

export type BackupDelivery = 'shared' | 'downloaded' | 'cancelled'

/**
 * Entrega el archivo de copia: con el menú de compartir del sistema si lo admite (en iPhone permite guardarlo en
 * Archivos/iCloud con un toque) y, si no, como descarga normal. Si cancelas el menú no cuenta como copia hecha.
 */
export async function deliverBackup(json: string, filename: string): Promise<BackupDelivery> {
  const file = new File([json], filename, { type: 'application/json' })
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Copia de PepperFit' })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // otro fallo (p. ej. se perdió el gesto del usuario): se descarga igualmente
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
  return 'downloaded'
}
