import { InstancedMesh, Mesh, type Object3D, type Scene } from 'three/webgpu'
import { config } from './config'
import type { ScaledPipeline } from './rendering/scaled-pipeline'

/** Prepares the materials of the whole area in the background, also of what is out of sight, so that the first turn does not stutter. drawn are things that must be prepared whatever config.start.warmsShapes says, because they were on the screen before */
export async function warmUp({ scene, pipeline, drawn }: { scene: Scene; pipeline: Pick<ScaledPipeline, 'compile'>; drawn?: Set<Object3D> }) {
  const objects: { object: Object3D; visible: boolean; frustumCulled: boolean }[] = []
  const seen = new Set<string>()
  scene.traverse((object) => objects.push({ object, visible: object.visible, frustumCulled: object.frustumCulled }))
  for (const { object } of objects) Object.assign(object, { visible: config.start.warmsShapes || isNew({ object, seen }) || drawn?.has(object) === true, frustumCulled: false })
  // everything is listed before the first wait, so what is hidden can be hidden again at once
  const compiled = pipeline.compile()
  for (const { object, ...before } of objects) Object.assign(object, before)
  await compiled
}

/** False for a mesh whose shaders another one needs too; its shape then only goes to the graphics chip once it is seen, which saves memory */
function isNew({ object, seen }: { object: Object3D; seen: Set<string> }) {
  if (!(object instanceof Mesh) || object.children.length > 0) return true
  const { geometry, material, receiveShadow } = object
  const materials = [material].flat().map(({ uuid }) => uuid)
  const instancing = object instanceof InstancedMesh ? `instanced ${object.instanceColor !== null}` : ''
  const key = [...materials, ...Object.keys(geometry.attributes), receiveShadow, instancing].join(' ')
  if (seen.has(key)) return false
  seen.add(key)
  return true
}
