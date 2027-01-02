import type { Node } from 'three/webgpu'
import { luminance, mix, vec3 } from 'three/tsl'

/** Colour of leaves in the sun: share of grey, and a warm tint */
const sunDull = 0.22
const sunTint = vec3(1.13, 0.985, 0.94)

/** Summer photos show leaves in the sun yellower and duller than in the shade */
export function sunlit(colour: Node<'vec3'>) {
  return mix(colour, vec3(luminance(colour)), sunDull).mul(sunTint)
}
