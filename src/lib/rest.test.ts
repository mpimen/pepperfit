import { describe, expect, it } from 'vitest'
import { KEEP_EXPIRED_MS, LIVE_ALERT_WINDOW_MS, restStatus, shouldAlert } from './rest'

const rest = { endsAt: 1_000_000, total: 90 }

describe('estado del descanso', () => {
  it('cuenta atrás mientras corre', () => {
    expect(restStatus(rest, rest.endsAt - 45_000)).toEqual({ phase: 'running', leftSec: 45, pct: 50 })
  })
  it('al vencer pasa a "terminado" y cuenta el exceso', () => {
    expect(restStatus(rest, rest.endsAt)).toEqual({ phase: 'done', overSec: 0 })
    expect(restStatus(rest, rest.endsAt + 72_500)).toEqual({ phase: 'done', overSec: 72 })
  })
})

describe('aviso sonoro', () => {
  it('suena una sola vez si se ve en vivo', () => {
    expect(shouldAlert(rest, rest.endsAt - 1, null)).toBe(false)
    expect(shouldAlert(rest, rest.endsAt + 100, null)).toBe(true)
    expect(shouldAlert(rest, rest.endsAt + 350, rest.endsAt)).toBe(false)
  })
  it('no suena si se descubre tarde (app en segundo plano)', () => {
    expect(shouldAlert(rest, rest.endsAt + LIVE_ALERT_WINDOW_MS + 1, null)).toBe(false)
  })
  it('un descanso nuevo vuelve a poder sonar', () => {
    const next = { endsAt: rest.endsAt + 90_000, total: 90 }
    expect(shouldAlert(next, next.endsAt + 100, rest.endsAt)).toBe(true)
  })
  it('se conserva un rato tras vencer', () => {
    expect(KEEP_EXPIRED_MS).toBeGreaterThan(LIVE_ALERT_WINDOW_MS)
  })
})
