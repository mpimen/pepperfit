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
