import { Color, MeshBasicNodeMaterial, type NodeMaterial } from 'three/webgpu'
import { uniform } from 'three/tsl'

/** A material of the same shape in one colour, without light, haze and pictures of its own, which shows what the light of the other one costs */
export function createFlatMaterial({ like, colour }: { like: NodeMaterial; colour: string }) {
  const { side, transparent, depthWrite, depthFunc, alphaTest, positionNode, opacityNode, mrtNode, contextNode } = like
  const material = new MeshBasicNodeMaterial({ side, transparent, depthWrite, depthFunc, alphaTest, fog: false })
  material.colorNode = uniform(new Color(colour))
  return Object.assign(material, { positionNode, opacityNode, mrtNode, contextNode })
}
