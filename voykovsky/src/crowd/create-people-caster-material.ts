import { DoubleSide, NoBlending, NodeMaterial } from 'three/webgpu'
import { attribute, Fn, positionLocal, uint, vec4 } from 'three/tsl'
import { recordSize, recordStart, type CrowdBuffers } from './crowd-buffers'
import { placeCorner } from './place-corner'

/** For shadow maps: only where people are, with the settings of the other casters of moving things. The meshes name their entries in the lists of who casts */
export function createPeopleCasterMaterial(buffers: CrowdBuffers) {
  const material = new NodeMaterial()
  Object.assign(material, { isShadowPassMaterial: true, name: 'people shadow', blending: NoBlending, fog: false, side: DoubleSide })
  material.colorNode = vec4(0, 0, 0, 1)
  const people = buffers.peopleNode
  material.positionNode = Fn(() => {
    const record = uint(people.element(uint(attribute<'float'>('entry'))).x).mul(recordSize).add(recordStart).toVar()
    const [root, size] = [0, 2].map((group) => people.element(record.add(group)).toVar())
    return placeCorner({ buffers, level: 2, first: uint(size.z), local: positionLocal.mul(size.x).toVar(), root }).place
  })()
  return material
}
