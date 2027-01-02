import { ColorManagement, NoToneMapping, type MRTNode, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { LookSwitch } from '../looks/look-switch'
import type { DeckRoad } from '../materials/find-deck-road'
import { warmUp } from '../warm-up'
import type { PondMirror } from '../world/water/pond-mirror'
import { createPipeline } from './create-pipeline'
import { createSceneOutputs } from './create-scene-outputs'
import { forgetPrograms, listDrawn } from './forget-programs'
import type { Lighting } from './lighting'
import type { PictureChain } from './picture-chain'

interface Source { renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; environment: Environment; lighting: Lighting; /** The avenue on its bridge */ deckRoad?: DeckRoad; ponds?: PondMirror[] }

/** The finished picture, of which only a share of the width and height is drawn; upscaling collects the rest over several frames */
export class ScaledPipeline {
  /** Drawn onto the finished picture in its own colours, for example rain, which anti-aliasing would wipe away; skipped while it is not visible */
  overlay?: Scene
  /** Called when another kind of anti-aliasing is shown, which has a depth of its own */
  onRebuilt = () => {}
  readonly looks: LookSwitch
  private readonly source: Source & { outputs: MRTNode }
  private parts: PictureChain
  private wantedScale = 1
  /** Counts the choices of anti-aliasing, so that only the last one is shown */
  private choices = 0
  /** Outputs of before, whose programs go when a chain with the new ones is shown, and what has to happen in that same turn */
  private stale: MRTNode[] = []
  private atSwap: (() => void)[] = []

  constructor(source: Source) {
    this.source = { ...source, outputs: createSceneOutputs(source.environment) }
    this.parts = createPipeline({ ...this.source, smoothing: config.picture.smoothing })
    this.looks = new LookSwitch({ ...source, chain: this.parts })
    // coarse textures hide a softer picture
    this.looks.onShown = () => this.setScale(this.wantedScale)
    this.setScale(config.picture.hasUpscaling ? config.picture.scale : 1)
  }

  get scale() {
    return this.parts.scale
  }

  /** The share that was asked for; a look with coarse textures may draw less */
  get chosenScale() {
    return this.wantedScale
  }

  get smoothing() {
    return this.parts.smoothing
  }

  /** Of the solid scene, for what hides the overlay */
  get depth() {
    return this.parts.depth
  }

  /** The pass that draws the scene, for other pictures that are to use its programs */
  get scenePass() {
    return this.parts.scenePass
  }

  setScale(wanted: number) {
    this.wantedScale = wanted
    this.parts.setScale(config.picture.hasUpscaling ? Math.min(wanted, this.looks.mostScale) : wanted)
    this.parts.apply()
  }

  /** Shows another kind of anti-aliasing. The picture before stays on the screen until the new one is ready, and of several quick choices only the last is shown */
  async setSmoothing(smoothing: string, { isForced = false } = {}) {
    const choice = ++this.choices
    if (smoothing === this.parts.smoothing && !isForced) return
    const chain = createPipeline({ ...this.source, smoothing })
    chain.setScale(this.scale)
    try {
      await this.prepare(chain)
    } catch (error) {
      chain.dispose()
      throw error
    }
    if (choice !== this.choices) return chain.dispose()
    const before = this.parts
    this.parts = chain
    this.looks.follow(chain)
    this.onRebuilt()
    before.dispose()
    for (const work of this.atSwap.splice(0)) work()
    for (const outputs of this.stale.splice(0)) void forgetPrograms({ renderer: this.source.renderer, outputs })
  }

  /** Makes all finishing steps again from what config.picture says now; the speed test compares settings with it */
  rebuild() {
    return this.setSmoothing(this.parts.smoothing, { isForced: true })
  }

  /** Builds the programs of the whole scene again beside the running picture, for settings that shaders read when they are built, and the finishing steps with them. atSwap runs in the turn in which they take over */
  remake({ atSwap }: { atSwap?: () => void } = {}) {
    this.stale.push(this.source.outputs)
    if (atSwap) this.atSwap.push(atSwap)
    // programs are kept by their outputs, so only new ones are built anew
    this.source.outputs = createSceneOutputs(this.source.environment)
    return this.setSmoothing(this.parts.smoothing, { isForced: true })
  }

  setOcclusionSamples(samples: number) {
    this.parts.setOcclusionSamples(samples)
  }

  render() {
    this.looks.update()
    this.source.lighting.streaks.draw(this.source)
    this.parts.pipeline.render()
    if (this.looks.finishFirst()) this.parts.pipeline.render()
    if (this.overlay?.visible) this.drawOver(this.overlay)
    this.looks.start()
  }

  /** Prepares the materials of everything that is visible without holding up the page */
  compile() {
    return this.compileChain(this.parts)
  }

  /** Whoever calls this may have made other things visible for it, which the kept sun shadows must not see */
  private compileChain(chain: PictureChain) {
    const release = this.source.lighting.shadows.hold()
    const compiled = chain.compile(this.source.renderer)
    release()
    return compiled
  }

  private async prepare(chain: PictureChain) {
    const { scene, renderer } = this.source
    // another number of samples needs other programs for the whole scene, also for what is out of sight, and so do other outputs
    if (chain.samples === this.parts.samples && this.stale.length === 0) await this.compileChain(chain)
    // with other outputs, what was on the screen so far needs its programs again, or the first picture would wait for all of them
    else await warmUp({ scene, pipeline: { compile: () => this.compileChain(chain) }, drawn: new Set(this.stale.flatMap((outputs) => [...listDrawn({ renderer, outputs })])) })
    await this.looks.prepareFor(chain)
  }

  private drawOver(overlay: Scene) {
    const { renderer, camera } = this.source
    const { autoClear, toneMapping, outputColorSpace } = renderer
    // as they are, colours go straight onto the screen without another full picture in between
    Object.assign(renderer, { autoClear: false, toneMapping: NoToneMapping, outputColorSpace: ColorManagement.workingColorSpace })
    renderer.render(overlay, camera)
    Object.assign(renderer, { autoClear, toneMapping, outputColorSpace })
  }
}
