import type { AdvertShape } from './advert-designs'

/** Place of a poster in the shared texture: left, top, width and height in pixels. Eight wide ones fill the left half, eight tall ones the right half, two more wide ones lie below those */
export function placeAdvert({ shape, index }: { shape: AdvertShape; index: number }) {
  if (shape === 'tall') return [1024 + (index % 4) * 256, Math.floor(index / 4) * 384, 256, 384]
  if (index < 8) return [(index % 2) * 512, Math.floor(index / 2) * 256, 512, 256]
  return [1024 + (index - 8) * 512, 768, 512, 256]
}
