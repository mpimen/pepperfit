import { describe, expect, it } from 'vitest'
import { REGIONS, TRACKED_MUSCLES, zoneWeights, type BodyZone } from '../coach/muscles'
import { SEED_EXERCISES } from '../db/seed-exercises'
import { BODY, Back, Front, type ZoneFn } from './BodyMap'

const drawn = (view: 'front' | 'back') => {
  const out = new Set<BodyZone>()
  const zone: ZoneFn = (z, children) => (out.add(z), children('x'))
  if (view === 'front') Front({ b: BODY.hombre, sex: 'hombre', zone })
  else Back({ b: BODY.hombre, zone })
  return out
}

describe('dibujo del cuerpo', () => {
  it('dibuja todas las partes y todos los músculos', () => {
    const all = new Set([...drawn('front'), ...drawn('back')])
    const expected = TRACKED_MUSCLES.flatMap((m) => ((REGIONS as Record<string, readonly string[]>)[m] ?? [m]) as BodyZone[])
    expect(expected.filter((z) => !all.has(z))).toEqual([])
  })

  it('ningún ejercicio del catálogo con músculos concretos sale sin nada coloreado', () => {
    const all = new Set([...drawn('front'), ...drawn('back')])
    const empty = SEED_EXERCISES.filter(([id, , muscle]) => muscle !== 'Cardio' && muscle !== 'Cuerpo completo' && !Object.entries(zoneWeights({ id, muscleGroup: muscle }, id)).some(([z, w]) => w! > 0 && all.has(z as BodyZone)))
    expect(empty.map(([id]) => id)).toEqual([])
  })
})
