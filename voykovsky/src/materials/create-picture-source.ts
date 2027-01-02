import { BlendMode, DoubleSide, MeshBasicNodeMaterial, NormalBlending, type Node, type NodeMaterial } from 'three/webgpu'
import { cameraViewMatrix, float, mrt, positionView, vec3, vec4 } from 'three/tsl'
import { leafRange, pictureDepth } from './far-tree-look'

/** What the material of leaves tells about itself for pictures: colour of the side that is seen, the way it looks, its share of the sky and whether it is wood */
export interface PictureLook { colour: Node<'vec3'>; normal: Node<'vec3'>; light: Node<'float'>; wood: Node<'float'> }

/** The same thing as another material shows, but as colour, normal, light and depth instead of lit; depthMaterial has the opacity where the first one leaves it out */
export function createPictureSource({ material, depthMaterial = material, look }: { material: NodeMaterial; depthMaterial?: NodeMaterial; look?: PictureLook }) {
  const source = new MeshBasicNodeMaterial({ side: DoubleSide, fog: false, alphaTest: depthMaterial.alphaTest, transparent: material.transparent, depthWrite: !material.transparent })
  source.positionNode = material.positionNode
  source.opacityNode = depthMaterial.opacityNode
  const opacity = material.transparent ? toNumber(material.opacityNode) : float(1)
  const colour = look?.colour ?? toVector(material.colorNode)
  const normal = look?.normal ?? toVector(material.normalNode)
  const light = look ? look.light.mul(leafRange).max(look.wood) : float(1)
  const depth = positionView.z.sub(cameraViewMatrix.mul(vec4(vec3(0), 1)).z)
  const shown = mrt({
    output: vec4(colour, opacity),
    info: vec4(normal.xy.mul(0.5).add(0.5), light, opacity),
    depth: vec4(depth.div(pictureDepth * 2).add(0.5).clamp(), 0, 0, opacity),
  })
  // twigs in front of others hide them only as far as they are opaque, in all three pictures
  if (material.transparent) for (const name of ['info', 'depth']) shown.setBlendMode(name, new BlendMode(NormalBlending))
  source.mrtNode = shown
  return source
}

function toVector(node: Node | null) {
  if (!isVector(node)) throw new Error('This material has no colour or normal to draw')
  return node
}

function toNumber(node: Node | null) {
  if (!isNumber(node)) throw new Error('This material has no opacity to draw')
  return node
}

function isVector(node: Node | null): node is Node<'vec3'> {
  return node !== null
}

function isNumber(node: Node | null): node is Node<'float'> {
  return node !== null
}
