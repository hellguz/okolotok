import { HalfFloatType, Mesh, RenderTarget, Scene, type PerspectiveCamera, type StorageBufferAttribute, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { Area } from '../world/area'
import { createLampStreaks } from './create-lamp-streaks'

/** Small picture of the streaks of light below all lamps, as wide as the view. mirror-in-water.ts adds it where the ground is wet; in dry weather and by day nothing is drawn */
export class LampStreaks {
  private target = new RenderTarget(640, 360, { type: HalfFloatType, depthBuffer: false })
  private scene = new Scene()
  private mesh: Mesh
  private environment: Environment

  constructor({ area, buffer, environment }: { area: Area; buffer: StorageBufferAttribute; environment: Environment }) {
    this.environment = environment
    this.mesh = createLampStreaks({ area, buffer, environment })
    this.mesh.visible = false
    this.scene.add(this.mesh)
  }

  get texture() {
    return this.target.texture
  }

  /** Call every frame before the scene is drawn */
  draw({ renderer, camera }: { renderer: WebGPURenderer; camera: PerspectiveCamera }) {
    const { lamps, wetness } = this.environment.uniforms
    const wasShown = this.mesh.visible
    this.mesh.visible = lamps.value > 0 && wetness.value > 0.3 && config.water.hasMirror && config.picture.hasOcclusion
    // one more time after the last streak, which empties the picture
    if (!this.mesh.visible && !wasShown) return
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, camera)
    renderer.setRenderTarget(previous)
  }
}
