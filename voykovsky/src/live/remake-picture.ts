import type { WebGPURenderer } from 'three/webgpu'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'

/** Puts the finishing steps together again after parts of the detail have changed them, with the programs of the whole scene where those read the config when they are built; atSwap runs in the turn in which the new ones take over. isPlain is for a phone that draws without finishing steps after a crash: it has no second picture to prepare beside the first, so its programs are built in the next one, which takes long once */
export function remakePicture({ renderer, pipeline, isPlain, hasPrograms, atSwap }: { renderer: WebGPURenderer; pipeline: ScaledPipeline; isPlain: boolean; hasPrograms: boolean; atSwap: () => void }) {
  if (!hasPrograms) return pipeline.rebuild()
  if (!isPlain) return pipeline.remake({ atSwap })
  renderer.contextNode.needsUpdate = true
  atSwap()
  return Promise.resolve()
}
