import { SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Material } from 'three/webgpu'
import type { Tram } from './tram'

/** Hangs the texts of a line onto the bones of a tram. Give the mesh another geometry for another line */
export function addTramSign({ tram, geometry, material }: { tram: Tram; geometry: BufferGeometry; material: Material }) {
  const body = tram.group.children.find((part) => part instanceof SkinnedMesh)
  if (!body) throw new Error('The tram has no mesh to share its bones')
  const sign = new SkinnedMesh(geometry, material)
  sign.bind(body.skeleton, tram.group.matrixWorld)
  sign.userData.tram = tram.state
  sign.receiveShadow = true
  sign.frustumCulled = false
  sign.boundingSphere = new Sphere(new Vector3(), Infinity)
  tram.group.add(sign)
  return sign
}
