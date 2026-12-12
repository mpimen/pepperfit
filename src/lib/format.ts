export function formatKg(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-'
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '').replace('.', ',')
}

export function formatVolume(kg: number): string {
  return `${Math.round(kg).toLocaleString('es-ES')} kg`
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h > 0 ? `${h} h ${m} min` : `${m} min`
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0')
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Acepta coma o punto decimal. Devuelve null si está vacío o no es número. */
export function parseNumber(input: string): number | null {
  const t = input.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function formatSet(s: { weightKg: number | null; reps: number | null }): string {
  if (s.reps === null && s.weightKg === null) return '-'
  if (!s.weightKg) return `${s.reps ?? 0} reps`
  return `${formatKg(s.weightKg)} kg × ${s.reps ?? 0}`
}

/** Nombre de un ejercicio de un entreno: el congelado al terminarlo o, en entrenos antiguos, el actual del catálogo. */
export function workoutExerciseName(e: { exerciseId: string; name?: string }, exMap: Map<string, { name: string }>): string {
  return e.name ?? exMap.get(e.exerciseId)?.name ?? 'Ejercicio borrado'
}

export function formatRepRange(min: number | null | undefined, max: number | null | undefined): string | null {
  if (min == null && max == null) return null
  if (min == null || max == null || min === max) return `${min ?? max} reps`
  return `${min}–${max} reps`
}

/** "hoy", "ayer", "hace 3 días" (por días de calendario). */
export function agoLabel(ts: number, now: number): string {
  const day = (t: number) => {
    const d = new Date(t)
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  }
  const n = Math.round((day(now) - day(ts)) / 86_400_000)
  if (n <= 0) return 'hoy'
  if (n === 1) return 'ayer'
  return `hace ${n} días`
}
