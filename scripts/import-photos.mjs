// Descarga las fotos del banco free-exercise-db (Unlicense, dominio público) para los ejercicios del catálogo
// que figuran en scripts/photo-map.json y las guarda reducidas en public/exercises/<id>.webp.
// No se ejecuta en el build: es un paso manual y solo hace falta si cambia el mapa.
//   node scripts/import-photos.mjs <carpeta-temporal>      (requiere ImageMagick: `magick`)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const tmp = process.argv[2]
if (!tmp) throw new Error('Indica una carpeta temporal vacía')
const map = JSON.parse(readFileSync(new URL('./photo-map.json', import.meta.url), 'utf8'))
const out = new URL('../public/exercises/', import.meta.url).pathname
const base = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises'
mkdirSync(out, { recursive: true })
mkdirSync(tmp, { recursive: true })

let total = 0
const done = []
for (const [id, src] of Object.entries(map)) {
  const res = await fetch(`${base}/${src}/0.jpg`)
  if (!res.ok) {
    console.warn(`SIN FOTO ${id} (${src}): ${res.status}`)
    continue
  }
  const raw = join(tmp, `${id}.jpg`)
  writeFileSync(raw, Buffer.from(await res.arrayBuffer()))
  const dest = join(out, `${id}.webp`)
  // 256 px de ancho máximo (se muestran a ≤ 64 px) y calidad moderada: ~5-10 KB por foto
  execFileSync('magick', [raw, '-resize', '256x256>', '-strip', '-quality', '72', dest])
  total += statSync(dest).size
  done.push(id)
}
// lista de ids con foto, para que la app no pida las que no existen
const list = done.map((id) => `  '${id}',`).join('\n')
writeFileSync(
  new URL('../src/db/seed-photos.ts', import.meta.url),
  `// Generado por scripts/import-photos.mjs (no editar a mano): ejercicios del catálogo con foto en public/exercises/.\n` +
    `// Fotos de free-exercise-db (Unlicense, dominio público): https://github.com/yuhonas/free-exercise-db\n` +
    `export const SEED_PHOTO_IDS: ReadonlySet<string> = new Set([\n${list}\n])\n`,
)
console.log(`${Object.keys(map).length} fotos, ${(total / 1024).toFixed(0)} KB en total`)
