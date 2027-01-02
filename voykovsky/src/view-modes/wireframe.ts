import { Color, DoubleSide, Mesh, MeshBasicNodeMaterial, NodeMaterial, QuadMesh, RenderTarget, Vector2, type TextureNode, type Object3D, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { float, mix, positionView, screenSize, screenUV, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { drawQuad } from './draw-quad'
import { LineDraws } from './line-draws'
import { LineIndices } from './line-indices'
import { pickFromKey } from './pick-from-key'
import { viewModes } from './view-mode-list'

/** Metres from which lines fade, as they would fill distant things, and the least that is left of them */
const [fadesFrom, faintest] = [35, 0.25]
/** Places around a pixel, in pixels, at which lines are counted */
const taps = [-12, -8, -4, 0, 4, 8, 12]
const paper = vec3(1)

/** Lines over the picture, lines on white, or colours for how close together they are */
export type WireDrawing = 'over' | 'only' | 'count'

/** Edges of all triangles in view, hidden behind surfaces. Made when lines are first chosen */
export class Wireframe {
  private readonly target = new RenderTarget(1, 1, { samples: config.viewModes.samples })
  private readonly surfaces = new MeshBasicNodeMaterial({ side: DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, fog: false })
  private readonly lines = new MeshBasicNodeMaterial({ side: DoubleSide, wireframe: true, forceSinglePass: true, fog: false })
  private readonly quads: Record<WireDrawing, QuadMesh>
  private readonly fades = uniform(1)
  private readonly indices: LineIndices
  private readonly draws: LineDraws
  private readonly input: { renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera }
  private readonly size = new Vector2()

  /** pickColour returns the screen colour for the lines of an object */
  constructor({ pickColour, ...input }: { renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; pickColour: (object: Object3D | null) => Color }) {
    this.input = input
    this.indices = new LineIndices(input.renderer)
    this.draws = new LineDraws(input.renderer)
    const colour = uniform(new Color()).onObjectUpdate(({ object }) => pickColour(object))
    const share = mix(float(1), positionView.length().div(fadesFrom).max(1).reciprocal().max(faintest), this.fades)
    this.lines.outputNode = vec4(colour.mul(share), share)
    this.lines.premultipliedAlpha = true
    const drawn = texture(this.target.texture)
    this.quads = {
      over: createQuad(drawn),
      only: createQuad(vec4(drawn.rgb.add(paper.mul(drawn.a.oneMinus())), 1)),
      count: createQuad(vec4(paintCount(drawn), 1)),
    }
  }

  /** Samples per pixel of the lines; the picture is made anew when it is next drawn */
  setSamples(samples: number) {
    if (this.target.samples === samples) return
    this.target.samples = samples
    this.target.dispose()
  }

  /** hidden are things without edges, such as the sky */
  draw({ kind, scale, hidden }: { kind: WireDrawing; scale: number; hidden: Object3D[] }) {
    const { renderer, scene, camera } = this.input
    renderer.getDrawingBufferSize(this.size).multiplyScalar(scale).floor()
    this.target.setSize(this.size.x, this.size.y)
    this.fades.value = kind === 'count' ? 0 : 1
    const { autoClear, transparent } = renderer
    const [target, override, colour, alpha] = [renderer.getRenderTarget(), scene.overrideMaterial, renderer.getClearColor(new Color()).clone(), renderer.getClearAlpha()]
    const shown = hidden.filter(({ visible }) => visible)
    for (const object of shown) object.visible = false
    renderer.setRenderTarget(this.target)
    renderer.setClearColor('#000000', 0)
    scene.overrideMaterial = this.surfaces
    Object.assign(renderer, { transparent: false, autoClear: true })
    renderer.render(scene, camera)
    scene.traverseVisible((object) => void (object instanceof Mesh && this.prepare(object)))
    scene.overrideMaterial = this.lines
    Object.assign(renderer, { transparent: true, autoClear: false })
    renderer.render(scene, camera)
    this.draws.restore()
    scene.overrideMaterial = override
    Object.assign(renderer, { transparent, autoClear })
    renderer.setClearColor(colour, alpha)
    renderer.setRenderTarget(target)
    for (const object of shown) object.visible = true
    drawQuad({ renderer, quad: this.quads[kind], isOver: kind === 'over' })
  }

  private prepare({ geometry }: Mesh) {
    this.indices.prepare(geometry)
    this.draws.use(geometry)
  }
}

/** The length of lines around a pixel tells how long the sides of the triangles there are */
function paintCount(drawn: TextureNode<'vec4'>) {
  const places = taps.flatMap((x) => taps.map((y) => vec2(x, y)))
  const covered = places.map((place) => drawn.sample(screenUV.add(place.div(screenSize))).a).reduce((sum, one) => sum.add(one)).div(places.length)
  // lines that cover each other hide a part of their length; right-angled triangles with sides of one pixel have 3.41 of it per pixel
  const side = float(3.41).div(covered.clamp(0, 0.97).oneMinus().log().negate().max(1e-4))
  const heat = pickFromKey({ key: viewModes.triangles.key, at: float(100).div(side).log2() })
  return mix(vec3(0.09, 0.11, 0.15), heat.mul(mix(float(0.8), float(1.15), drawn.a)), smoothstep(0, 0.01, covered))
}

function createQuad(colour: NodeMaterial['fragmentNode']) {
  const material = new NodeMaterial()
  material.name = 'Wireframe'
  material.fragmentNode = colour
  material.transparent = true
  material.premultipliedAlpha = true
  material.depthTest = false
  material.depthWrite = false
  return new QuadMesh(material)
}
