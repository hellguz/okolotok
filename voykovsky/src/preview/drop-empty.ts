import { InstancedMesh, Mesh, type Object3D } from 'three/webgpu'

/** Takes out meshes without content, which a cut area or a place with few things leaves behind and the graphics chip refuses */
export function dropEmpty(...groups: Object3D[]) {
  const empty: Object3D[] = []
  for (const group of groups) group.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const count = object.geometry.getAttribute('position')?.count ?? 0
    if (count === 0 || (object instanceof InstancedMesh && object.instanceMatrix.count === 0)) empty.push(object)
  })
  for (const object of empty) object.removeFromParent()
}
