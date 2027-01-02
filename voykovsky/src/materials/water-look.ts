import type { Node } from 'three/webgpu'
import { exp, mix, smoothstep, vec3 } from 'three/tsl'

/** Light that brown water scatters back, and dirt that dries on the ground */
const brown = vec3(0.066, 0.054, 0.04)
export const driedDirt = vec3(0.108, 0.094, 0.07)
/** Share of light lost per metre of water: clean, and the most that dirt adds */
const loss = { clean: 5, dirty: 85 }

/** Colour of the ground under some metres of water, which dirt from 0 to 1 makes brown and cloudy */
export function waterLook({ colour, depth, dirt }: { colour: Node<'vec3'>; depth: Node<'float'>; dirt: Node<'float'> }) {
  // light passes the water twice
  const left = exp(depth.max(0).mul(dirt.mul(loss.dirty).add(loss.clean)).mul(-2))
  return mix(brown.mul(smoothstep(0, 0.3, dirt).mul(0.85).add(0.15)), colour, left)
}
