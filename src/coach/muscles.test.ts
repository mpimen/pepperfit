import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../db/seed-exercises'
import { GRIPS_BY_EXERCISE, gripsFor, sameVariant, variantName } from '../lib/variant'
import { exerciseProfile, exerciseRegions, REGION_FOCUS } from './muscles'

const ids = new Set(SEED_EXERCISES.map(([id]) => id))

describe('partes del músculo', () => {
  it('las tablas solo usan ids del catálogo', () => {
    expect(Object.keys(REGION_FOCUS).filter((id) => !ids.has(id))).toEqual([])
    expect(Object.keys(GRIPS_BY_EXERCISE).filter((id) => !ids.has(id))).toEqual([])
  })

  it('el reparto por partes suma lo mismo que el músculo', () => {
    for (const [id] of SEED_EXERCISES) {
      const regions = exerciseRegions(undefined, id)
      const profile = exerciseProfile(undefined, id).muscles
      const chest = (regions['Pecho superior'] ?? 0) + (regions['Pecho medio'] ?? 0) + (regions['Pecho inferior'] ?? 0)
      expect(chest).toBeCloseTo(profile.Pecho ?? 0)
    }
  })

  it('press inclinado va al pecho superior; elevación lateral al deltoide lateral', () => {
    expect(exerciseRegions(undefined, 'incline-bench-press')['Pecho superior']).toBe(1)
    expect(exerciseRegions(undefined, 'lateral-raise')).toEqual({ 'Deltoide lateral': 1 })
  })
})

describe('agarres', () => {
  it('mismo ejercicio con otro agarre es otra variante; sin indicar = null', () => {
    expect(sameVariant({ exerciseId: 'lat-pulldown', grip: 'abierto' }, { exerciseId: 'lat-pulldown', grip: 'cerrado' })).toBe(false)
    expect(sameVariant({ exerciseId: 'lat-pulldown' }, { exerciseId: 'lat-pulldown', grip: null })).toBe(true)
    expect(variantName('Jalón al pecho', 'cerrado')).toBe('Jalón al pecho · cerrado')
  })

  it('jalón admite agarres; sentadilla no; un ejercicio propio admite todos', () => {
    expect(gripsFor({ id: 'lat-pulldown', isCustom: false })).toContain('cerrado')
    expect(gripsFor({ id: 'squat', isCustom: false })).toEqual([])
    expect(gripsFor({ id: 'mio', isCustom: true }).length).toBeGreaterThan(3)
  })
})
