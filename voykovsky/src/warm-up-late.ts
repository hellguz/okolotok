import { Light, type Object3D, type Scene } from 'three/webgpu'
import type { ScaledPipeline } from './rendering/scaled-pipeline'

/** Adds something to a running scene and prepares its materials beside the page. It is seen from the next picture on that is drawn after this is done */
export async function warmUpLate({ scene, pipeline, object }: { scene: Scene; pipeline: Pick<ScaledPipeline, 'compile'>; object: Object3D }) {
  // lights stay, as every material is made for them; all else is known already
  const others = scene.children.filter((child) => child.visible && !hasLight(child))
  const inside: { part: Object3D; visible: boolean; frustumCulled: boolean }[] = []
  object.traverse((part) => inside.push({ part, visible: part.visible, frustumCulled: part.frustumCulled }))
  scene.add(object)
  for (const child of others) child.visible = false
  // also what is out of sight, which would hold up the frame in which it is first seen
  for (const { part } of inside) Object.assign(part, { visible: true, frustumCulled: false })
  // everything is listed before the first wait
  const compiled = pipeline.compile()
  for (const child of others) child.visible = true
  for (const { part, ...before } of inside) Object.assign(part, before)
  object.visible = false
  await compiled
  object.visible = true
}

function hasLight(object: Object3D) {
  if (object instanceof Light) return true
  return object.children.some(hasLight)
}
