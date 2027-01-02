import { DepthTexture, LessEqualCompare, LinearFilter, UnsignedShortType } from 'three/webgpu'

/** Depths seen from lamps, one layer for each of their faces */
export function createLampDepths({ size, layers }: { size: number; layers: number }) {
  const depths = new DepthTexture(size, size, UnsignedShortType, undefined, undefined, undefined, LinearFilter, LinearFilter, undefined, undefined, layers)
  depths.compareFunction = LessEqualCompare
  depths.name = 'lamp shadows'
  return depths
}
