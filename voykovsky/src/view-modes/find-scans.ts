import { TextureNode, type Material, type Node } from 'three/webgpu'
import { uv } from 'three/tsl'
import { surfaceScans, type SurfaceScan } from '../materials/surface-scans'

/** The textures of a material and where they are read: as it registered them, or else the first one its colour is made of */
export function findScans(material: Material): SurfaceScan[] {
  const known = surfaceScans.get(material)
  if (known) return known()
  const map: unknown = Reflect.get(material, 'map')
  const colour: unknown = Reflect.get(material, 'colorNode')
  const found: TextureNode[] = []
  if (isNode(colour)) colour.traverse((node) => void (node instanceof TextureNode && found.push(node)))
  if (found.length > 0) return [{ map: found[0].value, st: toPlace(found[0].uvNode) }]
  return isTexture(map) ? [{ map, st: uv() }] : []
}

function toPlace(node: unknown): Node<'vec2'> {
  return isPlace(node) ? node : uv()
}

function isPlace(value: unknown): value is Node<'vec2'> {
  return isNode(value)
}

function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && 'isNode' in value
}

function isTexture(value: unknown): value is SurfaceScan['map'] {
  return typeof value === 'object' && value !== null && 'isTexture' in value
}
