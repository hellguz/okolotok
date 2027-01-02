import { EqualDepth, type Material, type Mesh } from 'three/webgpu'

/** Leaves are cut out of a picture, or drawn where their depth pass found them */
export function isLeafMesh(mesh: Mesh) {
  const materials: Material[] = [mesh.material].flat()
  return materials.some(({ alphaTest, depthFunc }) => alphaTest > 0 || depthFunc === EqualDepth)
}
