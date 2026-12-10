const KEY = 'pepperfit.rest'

export interface RestState {
  endsAt: number
  total: number
}

/** Un fin de descanso observado más tarde que esto (app en segundo plano) no hace sonar el aviso. */
export const LIVE_ALERT_WINDOW_MS = 2000
/** Cuánto se conserva un descanso ya vencido para enseñarlo al volver a la app. */
export const KEEP_EXPIRED_MS = 30 * 60 * 1000

export type RestStatus = { phase: 'running'; leftSec: number; pct: number } | { phase: 'done'; overSec: number }

export function restStatus(rest: RestState, now: number): RestStatus {
  if (now < rest.endsAt) {
    const leftSec = Math.ceil((rest.endsAt - now) / 1000)
    return { phase: 'running', leftSec, pct: Math.min(100, (leftSec / rest.total) * 100) }
  }
  return { phase: 'done', overSec: Math.floor((now - rest.endsAt) / 1000) }
}

/** ¿Toca sonar? Solo si el fin se ve en vivo y no se ha avisado ya de este descanso. */
export function shouldAlert(rest: RestState, now: number, alertedFor: number | null): boolean {
  return now >= rest.endsAt && now - rest.endsAt <= LIVE_ALERT_WINDOW_MS && alertedFor !== rest.endsAt
}

export function loadRest(now = Date.now()): RestState | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestState | null
    const valid = r && Number.isFinite(r.endsAt) && Number.isFinite(r.total) && r.total > 0
    return valid && now - r.endsAt <= KEEP_EXPIRED_MS ? r : null
  } catch {
    return null
  }
}

export function saveRest(r: RestState | null) {
  if (r) localStorage.setItem(KEY, JSON.stringify(r))
  else localStorage.removeItem(KEY)
}
