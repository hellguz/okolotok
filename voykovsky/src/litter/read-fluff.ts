import type { Node } from 'three/webgpu'
import { float, int, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { fluffLayer } from './litter-map-layout'

/** How much poplar fluff reaches a place, 0-1: most under and beside poplars, a little everywhere */
export function readFluff({ environment, place }: { environment: Environment; place: Node<'vec2'> }): Node<'float'> {
  const { tile, half } = environment.cover
  const at = place.div(half).mul(0.5).add(0.5).clamp(0.001, 0.999)
  return texture(tile, at).depth(int(fluffLayer)).level(float(0)).r
}
