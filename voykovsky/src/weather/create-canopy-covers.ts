import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, MaxEquation, Mesh, NodeMaterial, OneFactor } from 'three/webgpu'
import { float, positionWorld, vec4 } from 'three/tsl'
import type { Entrance } from '../world/facade-job'
import { shelterBase } from './shelter-size'

/** Metres added to a canopy's height, so that its lamp and the door below stay dry and its own snow stays */
const margin = 0.6

/** Rectangles that write the heights of all canopies above doors into the red channel; seen from above, cornices hide most of them */
export function createCanopyCovers(entrances: Entrance[]) {
  const corners = entrances.flatMap(({ canopy }) => canopy ? canopy.flatMap(({ x, y, z }) => [x, y, z]) : [])
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
  geometry.setIndex(Array.from({ length: corners.length / 12 }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat())
  // the larger number wins, which leaves the ways of cars in the other channels alone
  const material = new NodeMaterial()
  Object.assign(material, { side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor })
  material.fragmentNode = vec4(float(positionWorld.y).add(shelterBase + margin), 0, 0, 0)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}
