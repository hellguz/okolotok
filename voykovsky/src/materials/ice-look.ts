import type { Node } from 'three/webgpu'
import { float, mix, vec3 } from 'three/tsl'

/** Ice full of air, and the little light that clear ice scatters */
const [whiteIce, clearIce] = [vec3(0.4, 0.43, 0.46), vec3(0.012, 0.015, 0.018)]

/** Water that is frozen by a share, from clear and dark to white: its colour, roughness and how sharply it mirrors. Colour is that of the same water before it froze */
export function iceLook({ colour, frozen, white }: { colour: Node<'vec3'>; frozen: Node<'float'>; white: Node<'float'> }) {
  return {
    colour: mix(colour, mix(colour.mul(0.92).add(clearIce), whiteIce, white.mul(0.85)), frozen),
    rough: mix(float(0.07), mix(float(0.17), float(0.5), white), frozen),
    mirrors: mix(float(1), mix(float(0.76), float(0.25), white), frozen),
  }
}
