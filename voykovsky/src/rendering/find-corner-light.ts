import type { NodeBuilder } from 'three/webgpu'
import { config } from '../config'
import { cornerLights } from './corner-lights'

/** The light of the surroundings per corner, where the scene has it and twigs are to use it */
export function findCornerLight(builder: NodeBuilder) {
  // the typings leave it out
  const surroundings: unknown = Reflect.get(builder, 'environmentNode')
  return config.treeCost.twigsByCorner && typeof surroundings === 'object' && surroundings !== null ? cornerLights.get(surroundings) : undefined
}
