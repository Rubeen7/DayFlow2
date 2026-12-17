import { cachedFile, storeFile } from '../../core/sync/privateFiles'
import type { AccountRepository } from '../../core/sync/repository'
export async function compress(file: File) {
  if (
    !['image/jpeg', 'image/webp', 'image/png'].includes(file.type) ||
    !file.size ||
    file.size > 20 * 1024 * 1024
  )
    throw new Error('Elige un JPEG, PNG o WebP de hasta 20 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 55000000)
      throw new Error('Imagen demasiado grande.')
    // Dibujar solo los píxeles orientados y volver a codificar: sin EXIF ni GPS del original.
    const factor = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor))
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob && blob.size <= 10485760 && blob.type === 'image/jpeg'
            ? resolve(blob)
            : reject(new Error('No se pudo optimizar la foto.')),
        'image/jpeg',
        0.88,
      ),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
export async function photoBlob(repo: AccountRepository | null, file: string) {
  const owner = repo?.owner ?? 'guest'
  const local = await cachedFile(owner, file)
  if (local) return local
  const blob = await repo?.transport.downloadPhoto?.(file)
  if (!blob) throw new Error('Falta la imagen privada.')
  if (repo?.data.photos?.some((p) => p.file === file)) await storeFile(owner, file, blob)
  return blob
}
