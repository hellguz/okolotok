import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat } from 'three/webgpu'
import type { Area } from './area'
import { groundHeight } from './ground-height'

/** Metres between the heights that things on the ground read, the same as between the closest corners of the drawn ground */
export const heightStep = 1.25

/** Heights of the ground over the mapped area for the graphics chip, see read-height.ts. Half precision alone is off by up to 8 mm here, which buries leaves, so green holds what red leaves out */
export function createHeightTexture(area: Area) {
  const [columns, rows] = [area.halfX, area.halfZ].map((size) => Math.round((size * 2) / heightStep) + 1)
  const data = new Uint16Array(columns * rows * 2)
  for (let i = 0; i < columns * rows; i++) {
    const height = groundHeight({ area, x: (i % columns) * heightStep - area.halfX, z: Math.floor(i / columns) * heightStep - area.halfZ })
    data[i * 2] = DataUtils.toHalfFloat(height)
    data[i * 2 + 1] = DataUtils.toHalfFloat(height - DataUtils.fromHalfFloat(data[i * 2]))
  }
  const map = new DataTexture(data, columns, rows, RGFormat, HalfFloatType)
  map.minFilter = LinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}
