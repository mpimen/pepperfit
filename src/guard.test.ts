import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Una herramienta de compresión de contexto dejó una vez un texto de marcador en lugar del contenido de CLAUDE.md
// y se publicó sin que nadie lo notara. Este test lo detecta antes del despliegue (corre en CI).
// El patrón se arma por partes para que este archivo no se detecte a sí mismo.
const MARKERS = ['caveman' + ': aged', '<<' + 'ccr:']

const ROOT = process.cwd()
const ENTRIES = ['CLAUDE.md', 'README.md', 'docs', 'src']

function files(path: string): string[] {
  const st = statSync(join(ROOT, path), { throwIfNoEntry: false })
  if (!st) return []
  if (st.isFile()) return [path]
  return readdirSync(join(ROOT, path)).flatMap((n) => files(join(path, n)))
}

describe('archivos sin marcadores de herramientas', () => {
  const all = ENTRIES.flatMap(files).filter((f) => /\.(md|ts|tsx|css|json)$/.test(f))

  it('encuentra archivos que revisar', () => {
    expect(all.length).toBeGreaterThan(20)
  })

  it.each(MARKERS)('ningún archivo contiene %s', (marker) => {
    const bad = all.filter((f) => readFileSync(join(ROOT, f), 'utf8').includes(marker))
    expect(bad).toEqual([])
  })

  it('CLAUDE.md tiene contenido real', () => {
    expect(readFileSync(join(ROOT, 'CLAUDE.md'), 'utf8').length).toBeGreaterThan(1500)
  })
})
