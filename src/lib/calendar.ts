/** Utilidades de calendario (hora local, semanas de lunes a domingo). */

/** Clave de día local `AAAA-MM-DD`. */
export function dayKey(d: Date | number): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

/** Clave de mes `AAAA-MM` (month 0-11). */
export function monthKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

export function parseMonthKey(key: string | null | undefined): { year: number; month: number } | null {
  const m = key?.match(/^(\d{4})-(\d{2})$/)
  if (!m) return null
  const month = Number(m[2]) - 1
  return month >= 0 && month <= 11 ? { year: Number(m[1]), month } : null
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() }
}

/** Semanas del mes (lunes primero); los huecos fuera del mes son null. */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const cells: (Date | null)[] = [...Array(lead).fill(null)]
  for (let d = 1; d <= days; d++) cells.push(new Date(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (Date | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function formatMonth(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
}

/** Lunes a las 00:00 (hora local) de la semana de `ts`. */
export function weekStart(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

/**
 * Semanas seguidas (lunes a domingo) con al menos `target` entrenos. La semana en curso suma si ya llegaste al objetivo;
 * si aún no, no rompe la racha (todavía puedes cumplirlo).
 */
export function weeklyStreak(startedAts: number[], target: number, now: number): number {
  const need = Math.max(1, target)
  const perWeek = new Map<number, number>()
  for (const t of startedAts) perWeek.set(weekStart(t), (perWeek.get(weekStart(t)) ?? 0) + 1)
  let week = weekStart(now)
  let streak = 0
  if ((perWeek.get(week) ?? 0) >= need) streak++
  for (;;) {
    const d = new Date(week)
    d.setDate(d.getDate() - 7)
    week = d.getTime()
    if ((perWeek.get(week) ?? 0) < need) return streak
    streak++
  }
}
