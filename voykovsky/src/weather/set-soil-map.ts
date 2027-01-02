import { LinearFilter, RGFormat, type Texture } from 'three/webgpu'
import type { Environment } from '../environment/environment'

/** Hands the picture of public/data/soil.png (scripts/bake-soil.py) to everything that calls readSoil(); before the first frame */
export function setSoilMap({ environment, picture, halfX, halfZ }: { environment: Environment; picture: Texture<HTMLImageElement>; halfX: number; halfZ: number }) {
  const { soil, soilHalf } = environment.cover
  soil.image = picture.image
  soil.flipY = false
  // readSoil() takes red and green of the full size only
  soil.format = RGFormat
  soil.generateMipmaps = false
  soil.minFilter = LinearFilter
  soil.needsUpdate = true
  soilHalf.value.set(halfX, halfZ)
}
