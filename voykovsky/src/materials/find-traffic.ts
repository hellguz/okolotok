import type { Node, Texture } from 'three/webgpu'
import { float, texture } from 'three/tsl'

/** Level of the picture of roads whose pixels are about as wide as wheels throw grit */
const blurred = 2.8

/** How close busy streets are, 1 on the avenue, 0.5 on streets and 0 some metres beside them; place is 0-1 on the baked pictures */
export function findTraffic({ kinds, place }: { kinds: Texture; place: Node<'vec2'> }) {
  return texture(kinds, place).level(float(blurred)).r
}
