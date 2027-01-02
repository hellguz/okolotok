import { Mesh, type Camera, type Object3D } from 'three/webgpu'
import { isLeafMesh } from './is-leaf-mesh'

/** Triangles of the trees that the camera's layers show, in millions. renderer.info leaves them out, as it does not count indirect draws. Trees outside the view cone count too, since the graphics chip sorts those out */
export function countTreeTriangles({ trees, camera }: { trees: Object3D; camera: Camera }) {
  const found = { all: 0, leaves: 0 }
  trees.traverseVisible((object) => {
    if (!(object instanceof Mesh) || !object.layers.test(camera.layers)) return
    const triangles = countIndirect(object) / 1e6
    found.all += triangles
    if (isLeafMesh(object)) found.leaves += triangles
  })
  return found
}

/** Each command holds the corners of one shape and how many of them are drawn */
function countIndirect({ geometry }: Mesh) {
  const commands = geometry.getIndirect()
  if (!commands) return 0
  const { array } = commands
  return [geometry.indirectOffset].flat().reduce((sum, offset) => sum + (array[offset / 4] * array[offset / 4 + 1]) / 3, 0)
}
