import { Vector2, type Node, type PassNode, type PerspectiveCamera, type Texture, type WebGPURenderer } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { LookPictures } from './look-pictures'

/** Looks on top of the finished picture, which steps draw into the texture finished; smooth is the upscaling step, which may move every frame a little */
export function createLooks({ renderer, steps, finished, scenePass, smooth, camera }: { renderer: WebGPURenderer; steps: Node[]; finished: Texture; scenePass: PassNode; smooth: object; camera: PerspectiveCamera }) {
  const depth = scenePass.renderTarget.depthTexture
  if (!depth) throw new Error('The scene has no depth picture')
  const shift = Reflect.get(smooth, '_jitterOffset') ?? uniform(new Vector2())
  return new LookPictures({ renderer, source: { steps, finished, depth, shift, camera } })
}
