/** Foto propia de un ejercicio, para guardarla en el dispositivo y en las copias de seguridad. */

/** Lado máximo de una foto propia (se muestra pequeña; 512 px da nitidez en pantallas retina sin ocupar casi espacio). */
export const MAX_PHOTO_SIDE = 512

/** Redimensiona y recomprime a JPEG (Safari no codifica WebP). Lanza si el archivo no es una imagen. */
export async function resizePhoto(file: Blob, maxSide = MAX_PHOTO_SIDE): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  if (!blob) throw new Error('No se pudo procesar la imagen')
  return blob
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(bin)}`
}

/** null si no es una imagen en base64 válida: así una copia manipulada no mete datos que no sean fotos. */
export function dataUrlToBlob(url: unknown): Blob | null {
  if (typeof url !== 'string') return null
  const m = url.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/)
  if (!m) return null
  try {
    const bin = atob(m[2])
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes], { type: m[1] })
  } catch {
    return null
  }
}
