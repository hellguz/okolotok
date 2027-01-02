import { MeshBasicNodeMaterial, type Node } from 'three/webgpu'
import { float, Fn, mix, mrt, positionPrevious, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { bendLeaf } from './bend-leaf'

/** Millimetres above the ground would flicker further away */
const above = 0.002

/** Shadow of a curled leaf on the ground right under it, too small for the shadow maps */
export function createLeafShadeMaterial({ environment, pose, middle }: { environment: Environment; pose: Parameters<typeof bendLeaf>[0]; middle: Node<'vec3'> }) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const { sunDirection, wetness } = environment.uniforms
  const leaf = bendLeaf(pose)
  const sun = vec3(sunDirection)
  const throwing = vec2(sun.x, sun.z).div(sun.y.max(0.35)).mul(leaf.place.y.add(leaf.lift).max(0))
  material.positionNode = stay(middle.add(vec3(leaf.place.x.mul(1.06).sub(throwing.x), above, leaf.place.z.mul(1.06).sub(throwing.y))))
  material.colorNode = vec3(0)
  material.opacityNode = mix(float(0.45), float(0.25), wetness)
  // the ground keeps its own normals, which the occlusion reads
  material.mrtNode = mrt({ normal: vec4(0) })
  return material
}

const stay = Fn(([place]: [Node<'vec3'>]) => {
  const settled = place.toVar()
  positionPrevious.assign(settled)
  return settled
})
