import { LinearFilter, NoColorSpace, RenderTarget, UnsignedByteType, Vector2 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { config } from '../config'

/**
 * Picture of the prints around the visitor, seen from above, empty until somebody takes a step. Alpha is how much of a place is pressed. The other three are
 * multiplied by it: red and green the slope to the east and south, blue the height, all three with half for level ground (see read-prints.ts)
 */
export function createPrintMap() {
  const { pixels, reach } = config.prints
  const target = new RenderTarget(pixels, pixels, { type: UnsignedByteType, colorSpace: NoColorSpace, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false })
  target.texture.name = 'prints'
  return {
    target,
    /** Metres from the middle of the picture to its edge, and the place of the middle on the map */
    reach,
    middle: uniform(new Vector2()),
    /** 1 while there is a print in the picture */
    isUsed: uniform(0),
    /** How dark wet soles leave dry stones, 0 in frost and on wet ground; and how much soil is in that water */
    marks: uniform(0),
    earth: uniform(0),
  }
}
