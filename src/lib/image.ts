import type { Photo } from './ai'
async function draw(file: Blob, max: number, q: number) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/jpeg', q)
}
/** Shrinks the picture before upload (this also drops location data) and makes a small diary thumbnail. */
export async function preparePhoto(file: Blob): Promise<{ photo: Photo; preview: string; thumb: string }> {
  const preview = await draw(file, 1280, 0.82), thumb = await draw(file, 144, 0.7)
  return { photo: { base64: preview.split(',')[1], mime: 'image/jpeg' }, preview, thumb }
}
