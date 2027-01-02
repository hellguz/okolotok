import type { Node } from 'three/webgpu'
import { mx_noise_float, positionWorld, smoothstep } from 'three/tsl'

/** Where thick paint has come off, 0 to 1: a few large bare spots with small ones around them; share is about how much of the surface is bare */
export function createChips(share: number): Node<'float'> {
  const wide = mx_noise_float(positionWorld.mul(1.3))
  const middle = mx_noise_float(positionWorld.mul(7))
  const fine = mx_noise_float(positionWorld.mul(29))
  const edge = 0.62 - share * 2.2
  return smoothstep(edge, edge + 0.05, wide.mul(0.55).add(middle.mul(0.5)).add(fine.mul(0.28)))
}
