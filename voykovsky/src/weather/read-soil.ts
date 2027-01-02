import type { Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'

/**
 * Where soil is, from one baked map with half a metre per pixel; at is x and z in metres.
 * In x the soil, 0-1: 1 bare earth, about 0.8 worn edges and corners, 0.35 closed lawn, and on hard ground what is carried there, 0.6 beside bad edges to 0 three metres away.
 * In y how worn the lawn is, 0-1, and 0 on hard ground. One texture read, for every kind of shader; multiply by the uniform mud for the loose part.
 */
export function readSoil({ environment, at }: { environment: Environment; at: Node<'vec2'> }): Node<'vec2'> {
  const { soil, soilHalf } = environment.cover
  return texture(soil, at.add(soilHalf).div(soilHalf.mul(2))).level(float(0)).xy
}
