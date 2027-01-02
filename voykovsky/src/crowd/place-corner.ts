import type { Node } from 'three/webgpu'
import { attribute, cos, If, normalLocal, sin, vec3 } from 'three/tsl'
import { levelInfluences } from './bones'
import type { CrowdBuffers } from './crowd-buffers'
import { turnNodes } from './turn-nodes'

const { turn } = turnNodes

interface Corner {
  buffers: CrowdBuffers
  level: number
  /** Where the pose begins */
  first: Node<'uint'>
  local: Node<'vec3'>
  /** Place and turn of the person */
  root: Node<'vec4'>
}

/** Where the bones of a pose put a corner of the mesh, in metres of the model, and its normal there */
export function placeCorner({ buffers, level, first, local, root }: Corner) {
  const poses = buffers.posesNode
  const [bones, weights] = [attribute<'uvec4'>('skinIndex', 'uvec4'), attribute<'vec4'>('skinWeight', 'vec4')]
  const place = vec3(0).toVar()
  const turned = vec3(0).toVar()
  const parts = [[bones.x, weights.x], [bones.y, weights.y], [bones.z, weights.z], [bones.w, weights.w]] as const
  parts.slice(0, levelInfluences[level]).forEach(([bone, weight], i) => {
    const add = () => {
      const at = first.add(bone.mul(2)).toVar()
      const [rotation, shift] = [poses.element(at).toVar(), poses.element(at.add(1)).toVar()]
      place.addAssign(turn(rotation, local.mul(shift.w)).add(shift.xyz).mul(weight))
      turned.addAssign(turn(rotation, normalLocal).mul(weight))
    }
    if (i === 0) add()
    else If(weight.greaterThan(0), add)
  })
  return { place: aroundUp(place, root.w).add(root.xyz), normal: aroundUp(turned, root.w) }
}

function aroundUp(vector: Node<'vec3'>, angle: Node<'float'>) {
  const [c, s] = [cos(angle), sin(angle)]
  return vec3(vector.x.mul(c).add(vector.z.mul(s)), vector.y, vector.z.mul(c).sub(vector.x.mul(s)))
}
