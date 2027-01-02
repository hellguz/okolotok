import type { Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** The same map as in readSoil with its blue, for places with ground.wearMap: on asphalt how sound it is, 0 broken, .7 even, 1 a fresh patch; on open ground how tall the grass grows, 0 as mown to 1 weeds up to the knee */
export function readGroundState({ environment, at }: { environment: Environment; at: Node<'vec2'> }): Node<'vec3'> {
  const { soil, soilHalf } = environment.cover
  return texture(soil, at.add(soilHalf).div(soilHalf.mul(2))).level(float(0)).xyz
}
