import { DoubleSide, InstancedMesh, Mesh, NoBlending, NodeMaterial, SkinnedMesh } from 'three/webgpu'
import { vec4 } from 'three/tsl'

const material = createMaterial()

/** The outline of a mesh for the shadow map, on the same bones and in the same places */
export function createCaster(source: Mesh) {
  const mesh = copyMesh(source)
  mesh.matrixAutoUpdate = false
  mesh.frustumCulled = false
  mesh.visible = false
  return mesh
}

function copyMesh(source: Mesh) {
  if (source instanceof SkinnedMesh) {
    const mesh = new SkinnedMesh(source.geometry, material)
    mesh.bindMode = source.bindMode
    mesh.bind(source.skeleton, source.bindMatrix)
    return mesh
  }
  if (source instanceof InstancedMesh) {
    const mesh = new InstancedMesh(source.geometry, material, 0)
    mesh.instanceMatrix = source.instanceMatrix
    mesh.count = source.count
    return mesh
  }
  return new Mesh(source.geometry, material)
}

/** One for all of them, so that a new mover brings no new shader */
function createMaterial() {
  const caster = new NodeMaterial()
  Object.assign(caster, { isShadowPassMaterial: true, name: 'mover shadow', blending: NoBlending, fog: false, side: DoubleSide })
  caster.colorNode = vec4(0, 0, 0, 1)
  return caster
}
