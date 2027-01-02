import type { Object3D, Scene } from 'three/webgpu'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import { warmUpLate } from '../warm-up-late'

/** Compiles the materials of something that is not part of the scene yet beside the running picture, so that it can be shown in the turn in which this resolves without holding up a frame */
export async function prepareBeside({ scene, pipeline, object }: { scene: Scene; pipeline: Pick<ScaledPipeline, 'compile'>; object: Object3D }) {
  await warmUpLate({ scene, pipeline, object })
  scene.remove(object)
}
