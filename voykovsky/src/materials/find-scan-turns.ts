import type { Node } from 'three/webgpu'
import { floor, fract, mix, mod, smoothstep, vec2, vec3 } from 'three/tsl'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'

/** Share of the second direction of a scan, and the numbers of the regions that the first and the second direction lie in */
export interface ScanTurns { share: Node<'float'>; regions: Node<'vec2'> }

/** Winding regions a few metres wide, numbered one after the other: even ones lie in one direction, odd ones in the other. A number only changes where its direction is not seen */
export function findScanTurns(at: Node<'vec2'>, noise: GroundNoise = groundNoise) {
  const winding = noise(at.mul(0.3).add(40), 0.3).mul(2.5).add(at.x.mul(0.07)).add(at.y.mul(0.05)).add(200).toVar()
  const index = floor(winding).toVar()
  const isOdd = mod(index, 2).toVar()
  const next = smoothstep(0.35, 0.65, fract(winding)).toVar()
  return vec3(mix(next, next.oneMinus(), isOdd), vec2(index.add(isOdd), index.add(1).sub(isOdd)))
}
