import { Box3, PerspectiveCamera, Vector3, type PassNode, type RenderTarget, type Scene, type WebGPURenderer } from 'three/webgpu'
import type { PondMirror } from './pond-mirror'

/** What each side of the cube looks at, and what is up in it. The side that looks down is never read, as mirrored rays rise */
const faces = [
  { face: 0, ahead: new Vector3(-1, 0, 0), up: new Vector3(0, 1, 0) },
  { face: 1, ahead: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0) },
  { face: 2, ahead: new Vector3(0, 1, 0), up: new Vector3(0, 0, -1) },
  { face: 4, ahead: new Vector3(0, 0, 1), up: new Vector3(0, 1, 0) },
  { face: 5, ahead: new Vector3(0, 0, -1), up: new Vector3(0, 1, 0) },
]

export interface PondView { renderer: WebGPURenderer; scene: Scene; /** The pass of the main picture, whose programs draw the cube too */ pass: PassNode; /** Shows everything that this camera needs and returns what hides it again */ show: (camera: PerspectiveCamera) => () => void }

/** Takes the cube pictures of ponds, one side per step. It fills pictures of the same kinds as the main pass, so that no material has to be compiled for it */
export class PondCamera {
  private readonly camera: PerspectiveCamera
  /** Kept between the pictures: the renderer goes on reading the kind of its depth while it compiles something for the same pass */
  private kept: { pass: PassNode; side: number; target: RenderTarget } | undefined = undefined

  constructor() {
    this.camera = new PerspectiveCamera(90, 1, 0.3, 3000)
  }

  *take({ mirrors, view }: { mirrors: PondMirror[]; view: () => PondView }): Generator<void> {
    const [first] = mirrors
    if (!first) throw new Error('There is no pond to take a picture of')
    const { renderer, pass } = view()
    const side = first.cube.width
    const last = this.kept
    const target = this.findTarget({ pass, side })
    for (const mirror of mirrors) {
      const { x, y, z } = mirror.eye
      renderer.initRenderTarget(mirror.cube)
      this.camera.position.set(x, y, z)
      for (const { face, ahead, up } of faces) {
        this.camera.up.copy(up)
        this.camera.lookAt(x + ahead.x, y + ahead.y, z + ahead.z)
        this.draw({ target, view: view() })
        renderer.copyTextureToTexture(target.texture, mirror.cube.texture, new Box3(new Vector3(), new Vector3(side, side, 1)), new Vector3(0, 0, face))
        yield
      }
      mirror.isReady.value = 1
    }
    if (!last || last.target === target) return
    last.target.depthTexture?.dispose()
    last.target.dispose()
  }

  private findTarget({ pass, side }: { pass: PassNode; side: number }) {
    if (this.kept?.pass === pass && this.kept.side === side) return this.kept.target
    const target = pass.renderTarget.clone()
    target.setSize(side, side)
    this.kept = { pass, side, target }
    return target
  }

  private draw({ target, view: { renderer, scene, pass, show } }: { target: RenderTarget; view: PondView }) {
    const before = { target: renderer.getRenderTarget(), outputs: renderer.getMRT(), autoClear: renderer.autoClear }
    const hide = show(this.camera)
    renderer.setRenderTarget(target)
    renderer.setMRT(pass.getMRT())
    renderer.autoClear = true
    renderer.render(scene, this.camera)
    renderer.setRenderTarget(before.target)
    renderer.setMRT(before.outputs)
    renderer.autoClear = before.autoClear
    hide()
  }
}
