import type { Node, Texture } from 'three/webgpu'
import { float, texture } from 'three/tsl'

/** Smaller size of the surface mask in which a pixel is 1.6 metres wide */
const size = 3

/** 1 at the edge of a lawn or bed to 0 about 1.5 metres away from it. at runs from 0 to 1 over the surface mask; asphalt counts less because some of it runs on under the rim of the paving */
export function findLawnEdge({ surfaces, at }: { surfaces: Texture; at: Node<'vec2'> }) {
  const around = texture(surfaces, at).level(float(size)).toVar()
  return around.r.mul(0.6).add(around.g).oneMinus().mul(2.4).clamp()
}
