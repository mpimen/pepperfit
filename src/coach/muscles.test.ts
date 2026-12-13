import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../db/seed-exercises'
import { GRIPS_BY_EXERCISE, gripsFor, sameVariant, variantName } from '../lib/variant'
import { GRIPS } from '../db/types'
import { exerciseProfile, exerciseRegions, GRIP_REGION_FOCUS, REGION_FOCUS, REGIONS, type Region } from './muscles'

const ids = new Set(SEED_EXERCISES.map(([id]) => id))

describe('partes del músculo', () => {
  it('las tablas solo usan ids del catálogo', () => {
    expect(Object.keys(REGION_FOCUS).filter((id) => !ids.has(id))).toEqual([])
    expect(Object.keys(GRIPS_BY_EXERCISE).filter((id) => !ids.has(id))).toEqual([])
    expect(Object.keys(GRIP_REGION_FOCUS).filter((id) => !ids.has(id))).toEqual([])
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

describe('partes según el agarre', () => {
  const sum = (w: Partial<Record<Region, number>>, rs: readonly Region[]) => rs.reduce((n, r) => n + (w[r] ?? 0), 0)

  it('con cualquier agarre, cada músculo reparte exactamente su peso', () => {
    for (const [id] of SEED_EXERCISES)
      for (const grip of [null, ...GRIPS]) {
        const w = exerciseRegions(undefined, id, grip)
        const profile = exerciseProfile(undefined, id).muscles as Record<string, number>
        for (const [muscle, rs] of Object.entries(REGIONS)) expect(sum(w, rs)).toBeCloseTo(profile[muscle] ?? 0)
      }
  })

  it('jalón abierto carga espalda alta; cerrado, dorsal', () => {
    expect(exerciseRegions(undefined, 'lat-pulldown', 'abierto')['Espalda media']).toBeGreaterThan(0)
    expect(exerciseRegions(undefined, 'lat-pulldown', 'cerrado')).toMatchObject({ Dorsal: 1 })
    expect(exerciseRegions(undefined, 'lat-pulldown', 'cerrado')['Espalda media']).toBeUndefined()
  })

  it('curl con cuerda o martillo → braquial; banca cerrada suma tríceps lateral', () => {
    expect(exerciseRegions(undefined, 'cable-curl', 'cuerda')).toMatchObject({ Braquial: 1 })
    expect(exerciseRegions(undefined, 'hammer-curl')).toMatchObject({ Braquial: 1 })
    expect(exerciseRegions(undefined, 'bench-press', 'cerrado')['Tríceps cabeza larga']).toBeUndefined()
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
