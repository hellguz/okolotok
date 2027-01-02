import { MathUtils, type Texture } from 'three/webgpu'
import { findPicture } from '../storage/find-picture'

/** Kinds of road between which yards end and streets begin, whose snow wheels and ploughs take away, as in cover-ground.ts */
const [yard, street] = [0.35, 0.8]

/** Share of every cell of a grid over the area that is road with traffic, 0-1, row by row; the pictures are the maps of surfaces and of their kinds */
export function measureRoads({ surfaces, kinds, columns, rows }: { surfaces: Texture; kinds: Texture; columns: number; rows: number }) {
  const [asphalt, busy] = [surfaces, kinds].map((map) => shrink({ image: findPicture(map), columns, rows }))
  return Float32Array.from({ length: columns * rows }, (_, i) => (asphalt[i * 4] / 255) * MathUtils.smoothstep((busy[i * 4] / 255) * 2, yard, street))
}

function shrink({ image, columns, rows }: { image: HTMLImageElement | ImageBitmap; columns: number; rows: number }) {
  const context = new OffscreenCanvas(columns, rows).getContext('2d')
  if (!context) throw new Error('The map of surfaces cannot be read')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, columns, rows)
  return context.getImageData(0, 0, columns, rows).data
}
