import type { Photo } from './ai'
import { signature } from './look'
async function draw(file: Blob, max: number, q: number) {
  const c = await paint(file, max)
  return { url: c.toDataURL('image/jpeg', q), c }
}
async function paint(file: Blob, max: number) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c
}
export interface Prepared { photo: Photo; preview: string; thumb: string; sig: string }
/**
 * 784 px is 28 patches of 28 px, which is how Claude counts picture tokens. A 4:3 photo costs 588 tokens
 * instead of about 1,600 at 1,280 px. Redrawing it also drops location data.
 */
export async function preparePhoto(file: Blob): Promise<Prepared> {
  const big = await draw(file, 784, 0.8), small = await draw(file, 144, 0.7)
  const px = small.c.getContext('2d')!.getImageData(0, 0, small.c.width, small.c.height)
  return { photo: { base64: big.url.split(',')[1], mime: 'image/jpeg' }, preview: big.url, thumb: small.url, sig: signature(px.data, px.width, px.height) }
}
