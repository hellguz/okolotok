import { Color, type Object3D, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { SceneLayers } from '../layers/scene-layers'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import { SurfaceView } from './surface-view'
import { viewModes, type ViewMode, type ViewModeLook } from './view-mode-list'
import { Wireframe } from './wireframe'

export type WireKind = 'off' | 'over' | 'only'
export type WireColours = 'kinds' | 'black' | 'own'

interface Input { renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; environment: Environment; pipeline: Pick<ScaledPipeline, 'scale'>; layers: SceneLayers; bodiless: Object3D[] }

const black = new Color(0, 0, 0)

/** Other ways to look at the scene: one property of its surfaces, and the edges of its triangles. The usual picture is left alone, and nothing is made until one is chosen */
export class SceneViews {
  readonly settings: { mode: ViewMode; wire: WireKind; colours: WireColours; colour: string } = { mode: 'normal', wire: 'off', colours: 'kinds', colour: '#ff5500' }
  /** The mode on the screen; the wanted one follows when its shaders are ready */
  private shown: ViewMode = 'normal'
  private readonly input: Input
  private surfaces?: SurfaceView
  private preparing?: Promise<void>
  private wires?: Wireframe
  private readonly ownColour = new Color()
  private readonly layerColours = new Map<string, Color>()

  /** bodiless are things without a surface, such as the sky and the glow of lamps */
  constructor(input: Input) {
    this.input = input
  }

  /** The wanted mode is not on the screen yet */
  get isWaiting() {
    return this.shown !== this.settings.mode
  }

  /** Call after changing the settings */
  async apply() {
    const { mode, colour } = this.settings
    this.ownColour.set(colour).convertLinearToSRGB()
    const isOfSurfaces = mode !== 'normal' && !isCounted(mode)
    if (isOfSurfaces) await this.prepareSurfaces()
    // another one was chosen meanwhile
    if (mode !== this.settings.mode) return
    if (isOfSurfaces) this.surfaces?.choose(mode)
    this.shown = mode
  }

  /** Follows config.viewModes.samples after it has changed; what is on the screen stays until its successor is ready, and what was never chosen is still not made */
  async remake() {
    this.wires?.setSamples(config.viewModes.samples)
    const before = this.surfaces
    if (!before) return
    const made = new SurfaceView(this.input)
    this.preparing = made.prepare().then(() => {
      if (this.shown !== 'normal' && !isCounted(this.shown)) made.choose(this.shown)
      this.surfaces = made
      before.dispose()
    })
    await this.preparing
  }

  /** Draws everything in place of the usual picture, which drawUsual() draws */
  draw(drawUsual: () => void) {
    const { wire } = this.settings
    if (this.shown === 'normal' && wire === 'off') return drawUsual()
    const { bodiless: hidden, pipeline } = this.input
    const scale = Math.min(pipeline.scale, 1)
    if (isCounted(this.shown)) return this.getWires().draw({ kind: 'count', scale, hidden })
    if (wire !== 'only') {
      if (this.shown === 'normal') drawUsual()
      else this.surfaces?.draw({ scale, hidden })
    }
    if (wire !== 'off') this.getWires().draw({ kind: wire, scale, hidden })
  }

  private getWires() {
    this.wires ??= new Wireframe({ ...this.input, pickColour: (object) => this.pickColour(object) })
    return this.wires
  }

  private prepareSurfaces() {
    this.surfaces ??= new SurfaceView(this.input)
    this.preparing ??= this.surfaces.prepare()
    return this.preparing
  }

  private pickColour(object: Object3D | null) {
    const { colours } = this.settings
    if (colours === 'own') return this.ownColour
    const layer = colours === 'kinds' && object ? this.input.layers.find(object) : undefined
    if (!layer) return black
    const known = this.layerColours.get(layer.name) ?? new Color(layer.colour).convertLinearToSRGB()
    this.layerColours.set(layer.name, known)
    return known
  }
}

function isCounted(mode: ViewMode) {
  const { isCounted = false }: ViewModeLook = viewModes[mode]
  return isCounted
}
