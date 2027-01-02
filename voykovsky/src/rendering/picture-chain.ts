import type { Node, PassNode, RenderPipeline, RTTNode, Texture, TextureNode, WebGPURenderer } from 'three/webgpu'
import type GTAONode from 'three/addons/tsl/display/GTAONode.js'
import { config } from '../config'
import type { LookPictures } from '../looks/look-pictures'
import { mipBias } from '../materials/mip-bias'
import { samplesOf } from './samples-of'

/** Corners are darkened with half of the drawn width and height */
const occlusionShare = 0.5

/** scaled must get the size of the drawn picture, loading are textures whose files are still being read, and steps hold pictures of their own on the graphics chip */
interface Parts { smoothing: string; depth: TextureNode; pipeline: RenderPipeline; scenePass: PassNode; scaled: RTTNode[]; occlusion?: GTAONode; loading: Texture<HTMLImageElement>[]; steps: Node[]; looks: LookPictures }

/** All steps from the drawn scene to the finished picture, for one kind of anti-aliasing */
export class PictureChain {
  readonly smoothing: string
  readonly depth: TextureNode
  readonly pipeline: RenderPipeline
  readonly scenePass: PassNode
  readonly looks: LookPictures
  private readonly parts: Parts

  constructor(parts: Parts) {
    this.parts = parts
    this.smoothing = parts.smoothing
    this.depth = parts.depth
    this.pipeline = parts.pipeline
    this.scenePass = parts.scenePass
    this.looks = parts.looks
  }

  get scale() {
    return this.scenePass.getResolutionScale()
  }

  /** Samples per pixel of the drawn scene */
  get samples() {
    return samplesOf(this.smoothing)
  }

  setScale(scale: number) {
    const { scaled, occlusion } = this.parts
    this.scenePass.setResolutionScale(scale)
    for (const picture of scaled) picture.setResolutionScale(scale)
    if (occlusion) occlusion.resolutionScale = scale * occlusionShare
  }

  /** Samples that find the dark corners; the step compiles itself again for another number */
  setOcclusionSamples(samples: number) {
    if (this.parts.occlusion) this.parts.occlusion.samples.value = samples
  }

  /** Has what the rest of the scene reads follow this chain; call when it is shown */
  apply() {
    config.picture.smoothing = this.smoothing
    mipBias.value = this.smoothing === 'temporal' ? Math.log2(this.scale) : 0
  }

  /** Prepares the materials of everything that is visible without holding up the page */
  async compile(renderer: WebGPURenderer) {
    await Promise.all([this.scenePass.compileAsync(renderer), ...this.parts.loading.map(finishLoading)])
  }

  dispose() {
    const { pipeline, scenePass, steps, looks } = this.parts
    void looks.dispose()
    pipeline.dispose()
    for (const step of steps) step.dispose()
    scenePass.dispose()
  }
}

async function finishLoading(texture: Texture<HTMLImageElement>) {
  await texture.image?.decode()
  texture.needsUpdate = true
}
