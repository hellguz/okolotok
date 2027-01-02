import type { PerspectiveCamera, WebGPURenderer } from 'three/webgpu'
import type { Environment } from '../environment/environment'
import type { PictureChain } from '../rendering/picture-chain'
import { FollowTurns } from './follow-turns'
import { looks, realistic, type LookSettings } from './looks'
import { readLook } from './read-look'

interface Parts { renderer: WebGPURenderer; camera: PerspectiveCamera; environment: Environment; chain: PictureChain }

/** Swaps the last step of the picture. The realistic look has none: it is drawn by the untouched pipeline */
export class LookSwitch {
  /** Called when another look was chosen, and when it is shown */
  onChosen = () => {}
  onShown = () => {}
  /** Resolves once the wanted look is shown */
  ready: Promise<void> = Promise.resolve()
  private readonly parts: Parts
  private plain: unknown
  private chain: PictureChain
  private readonly turns = new FollowTurns()
  private wanted: string = realistic
  private shown: string = realistic
  private hasStarted = false
  /** Only the plain picture puts the steps of a chain together, so it is drawn first on every chain */
  private isFresh = true

  constructor(parts: Parts) {
    this.parts = parts
    this.chain = parts.chain
    this.plain = Reflect.get(this.chain.pipeline, '_quadMesh')
  }

  /** Name of the look that was chosen last; it is shown as soon as it is prepared */
  get name() {
    return this.wanted
  }

  get names() {
    return [realistic, ...Object.keys(looks)]
  }

  get settings(): LookSettings | undefined {
    return this.chain.looks.get(this.wanted)?.values.settings
  }

  /** Largest share of width and height worth drawing under the shown look */
  get mostScale() {
    return looks[this.shown]?.sharpest ?? 1
  }

  next() {
    const { names } = this
    return this.show(names[(names.indexOf(this.wanted) + 1) % names.length])
  }

  show(name: string) {
    this.wanted = name
    this.ready = this.prepare(name)
    this.onChosen()
    return this.ready
  }

  /** After another palette was chosen in the settings; everything else is read before each frame */
  showColours() {
    const values = this.chain.looks.get(this.wanted)?.values
    values?.palette.fill(values.settings.colours)
  }

  /** Resolves once the wanted look is ready on another chain, also if a different one was chosen meanwhile */
  async prepareFor({ looks: pictures }: PictureChain) {
    let name
    while (name !== this.wanted) {
      name = this.wanted
      await pictures.prepare(name)
    }
  }

  /** Goes on with a chain for which the wanted look is ready */
  follow(chain: PictureChain) {
    // the chain before gets back what it was made with, so that it disposes of it
    Reflect.set(this.chain.pipeline, '_quadMesh', this.plain)
    this.chain = chain
    this.plain = Reflect.get(chain.pipeline, '_quadMesh')
    this.isFresh = true
    this.place(this.wanted)
  }

  /** Call before every frame */
  update() {
    const { renderer, camera, environment } = this.parts
    const picture = this.chain.looks.get(this.shown)
    if (!picture) return
    const turned = this.turns.update({ camera, height: renderer.domElement.height })
    picture.values.update({ elevation: environment.elevation, turned, ratio: renderer.getPixelRatio() })
  }

  /** Call after the picture is drawn; true if it was the first one of a chain and has to be drawn again with the look */
  finishFirst() {
    if (!this.isFresh) return false
    this.isFresh = false
    this.place(this.shown)
    return this.shown !== realistic
  }

  /** Call after every frame: the look of the address waits for the first finished picture */
  start() {
    if (this.hasStarted) return
    this.hasStarted = true
    const name = readLook()
    if (name !== realistic) void this.show(name)
  }

  private async prepare(name: string) {
    const { chain } = this
    await chain.looks.prepare(name)
    // meanwhile another one may have been chosen, or another chain shows this one by itself
    if (name === this.wanted && chain === this.chain) this.place(name)
  }

  private place(name: string) {
    this.shown = name
    if (!this.isFresh) Reflect.set(this.chain.pipeline, '_quadMesh', this.chain.looks.get(name)?.quad ?? this.plain)
    this.onShown()
  }
}
