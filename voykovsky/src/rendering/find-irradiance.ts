import type { Node, NodeBuilder } from 'three/webgpu'
import { context, float, normalWorld } from 'three/tsl'

/** Light of the surroundings that a dull surface receives, divided by pi, for materials that ask for it themselves; undefined in scenes that have none */
export function findIrradiance(builder: NodeBuilder): Node<'vec3'> | undefined {
  // the typings leave it out
  const surroundings: unknown = Reflect.get(builder, 'environmentNode')
  if (!isVector(surroundings)) return undefined
  return context(surroundings, { getUV: () => normalWorld, getTextureLevel: () => float(1) })
}

function isVector(node: unknown): node is Node<'vec3'> {
  return typeof node === 'object' && node !== null && 'isNode' in node
}
