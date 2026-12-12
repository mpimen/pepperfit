import { uid } from './id'

interface Linkable {
  supersetId?: string | null
}

export type SupersetPos = 'first' | 'middle' | 'last' | null

/** Posición de cada ejercicio en su superserie. Solo cuentan ejercicios seguidos con el mismo id; uno suelto no es superserie. */
export function supersetPositions(list: Linkable[]): SupersetPos[] {
  return list.map((e, i) => {
    const id = e.supersetId
    if (!id) return null
    const prev = list[i - 1]?.supersetId === id
    const next = list[i + 1]?.supersetId === id
    return prev && next ? 'middle' : prev ? 'last' : next ? 'first' : null
  })
}

/** En una superserie se descansa solo al acabar el último ejercicio de la vuelta. */
export function restsAfter(list: Linkable[], idx: number): boolean {
  const pos = supersetPositions(list)[idx]
  return pos === null || pos === 'last'
}

/** Une el ejercicio `idx` con el siguiente (si ya estaban unidos, los separa). Devuelve una lista nueva. */
export function toggleSupersetWithNext<T extends Linkable>(list: T[], idx: number): T[] {
  const a = list[idx]
  const b = list[idx + 1]
  if (!a || !b) return list
  const out = [...list]
  if (a.supersetId && a.supersetId === b.supersetId) {
    // separar: lo que va desde b en adelante con ese id pasa a un id nuevo (o a ninguno si se queda solo)
    const fresh = uid()
    for (let j = idx + 1; j < out.length && out[j].supersetId === a.supersetId; j++) out[j] = { ...out[j], supersetId: fresh }
  } else {
    const id = a.supersetId ?? b.supersetId ?? uid()
    out[idx] = { ...a, supersetId: id }
    // si b ya estaba en otra superserie, todo su grupo se une
    const old = b.supersetId
    for (let j = idx + 1; j < out.length && (j === idx + 1 || (old && out[j].supersetId === old)); j++) out[j] = { ...out[j], supersetId: id }
  }
  return normalizeSupersets(out)
}

/** Quita ids de superserie que se han quedado sueltos (p. ej. tras mover o quitar un ejercicio). */
export function normalizeSupersets<T extends Linkable>(list: T[]): T[] {
  const pos = supersetPositions(list)
  return list.map((e, i) => (e.supersetId && pos[i] === null ? { ...e, supersetId: null } : e))
}
