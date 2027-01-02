import { ColorManagement, NodeMaterial, NoToneMapping, QuadMesh, type DepthTexture, type Node, type PerspectiveCamera, type Texture, type WebGPURenderer } from 'three/webgpu'
import { positionGeometry, texture, uniform, vec4 } from 'three/tsl'
import { AfterPictureNode } from './after-picture-node'
import { createLookNode } from './create-look-node'
import { findFarShare } from './find-far-share'
import { LookValues } from './look-values'
import type { Look, LookSettings } from './looks'

/** steps draw the finished picture into the texture finished, the last one after the others; shift is the offset in drawn pixels that upscaling gives each frame */
export interface Finished { steps: Node[]; finished: Texture; depth: DepthTexture; shift: Node<'vec2'>; camera: PerspectiveCamera }

/** One look, ready to be shown instead of the plain finished picture */
export class LookPicture {
  readonly values: LookValues
  readonly quad: LookQuad
  private readonly node: AfterPictureNode

  constructor({ look, settings, source: { steps, finished, depth, shift, camera } }: { look: Look; settings: LookSettings; source: Finished }) {
    this.values = new LookValues({ look, settings, camera })
    const { uniforms, palette } = this.values
    const drawn = createLookNode({
      look,
      source: {
        picture: (at) => texture(finished).sample(at).rgb,
        palette: palette.texture,
        far: () => findFarShare({ depth, shift, near: uniform(camera.near), far: uniform(camera.far) }),
        direction: () => this.values.findDirection(),
        uniforms,
      },
    })
    this.node = new AfterPictureNode({ steps, look: drawn })
    this.quad = new LookQuad(this.node)
    this.quad.name = look.label
  }

  dispose() {
    for (const material of [this.quad.material].flat()) material.dispose()
    this.values.dispose()
  }

  /** Compiles without holding up the page, so that the picture before stays until this one can be shown */
  async prepare(renderer: WebGPURenderer) {
    const { toneMapping, outputColorSpace } = renderer
    // the same state as while drawing, or the compiled program would not be found again
    renderer.toneMapping = NoToneMapping
    renderer.outputColorSpace = ColorManagement.workingColorSpace
    const compiling = renderer.compileAsync(this.quad, this.quad.camera)
    Object.assign(renderer, { toneMapping, outputColorSpace })
    await compiling
    this.node.isPreparing = false
  }
}

/** Always drawn with its own corners, so that preparing and drawing use one and the same program */
class LookQuad extends QuadMesh {
  constructor(node: Node<'vec4'>) {
    const material = new NodeMaterial()
    material.name = 'Look'
    material.vertexNode = vec4(positionGeometry.xy, 0, 1)
    material.fragmentNode = node
    super(material)
    this.frustumCulled = false
  }

  override render(renderer: WebGPURenderer) {
    renderer.render(this, this.camera)
  }
}
