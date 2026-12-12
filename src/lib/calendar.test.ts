import { describe, expect, it } from 'vitest'
import { addMonths, dayKey, monthGrid, parseMonthKey } from './calendar'

describe('calendario', () => {
  it('diciembre de 2026 empieza en martes: un hueco el lunes', () => {
    const weeks = monthGrid(2026, 11)
    expect(weeks[0][0]).toBeNull()
    expect(weeks[0][1]?.getDate()).toBe(1)
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
  })

  it('un mes que empieza en lunes no tiene hueco inicial', () => {
    expect(monthGrid(2026, 5)[0][0]?.getDate()).toBe(1) // 1 de junio de 2026 es lunes
  })

  it('claves de día y mes, y cambio de año', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(parseMonthKey('2026-12')).toEqual({ year: 2026, month: 11 })
    expect(parseMonthKey('2026-13')).toBeNull()
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
  })
})
