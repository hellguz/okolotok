import { Color, NodeMaterial, NoToneMapping, QuadMesh, SRGBColorSpace, type Node, type NodeBuilder, type Object3D, type PassNode, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { context, float, frontFacing, mix, normalView, normalViewGeometry, pass, renderOutput, screenSize, screenUV, select, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { surfaceScans } from '../materials/surface-scans'
import { developPhoto } from '../rendering/develop-photo'
import { warmUp } from '../warm-up'
import { drawQuad } from './draw-quad'
import { showSurface } from './show-surface'
import { numberOf, viewModes, type ViewMode, type ViewModeLook } from './view-mode-list'

interface Input { renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; environment: Environment }

/** Draws the scene once more in its own way, with one property of the surfaces instead of the finished picture. Made when the first view is chosen */
export class SurfaceView {
  private readonly input: Input
  private readonly mode = uniform(0)
  private readonly share = uniform(1)
  private readonly background = uniform(new Color())
  private readonly scenePass: PassNode
  private readonly plain: QuadMesh
  private lit?: QuadMesh
  private occlusion?: ReturnType<typeof ao>
  private isLit = false

  constructor(input: Input) {
    this.input = input
    const { scene, camera } = input
    this.scenePass = pass(scene, camera, { samples: config.viewModes.samples })
    this.scenePass.name = 'Surface view'
    this.scenePass.contextNode = context({
      getOutput: (finished: Node<'vec4'>, builder: NodeBuilder) => showSurface({ finished, builder, mode: this.mode, share: this.share }),
      overrideNodes: new Map([[normalView, (builder: NodeBuilder) => this.pickNormal(builder)]]),
    })
    const seen = this.scenePass.getTextureNode('output')
    this.plain = createQuad(vec4(seen.rgb.add(this.background.mul(seen.a.oneMinus())), 1))
  }

  /** Compiles the shaders beside the page, as the usual picture does at the start */
  prepare() {
    const { renderer, scene } = this.input
    return warmUp({ scene, pipeline: { compile: () => this.scenePass.compileAsync(renderer) } })
  }

  choose(mode: ViewMode) {
    const { isLit = false, background = '#000000' }: ViewModeLook = viewModes[mode]
    this.mode.value = numberOf(mode)
    this.background.value.set(background).convertLinearToSRGB()
    this.isLit = isLit
    if (isLit) this.lit ??= this.createLitQuad()
  }

  /** scale is the drawn share of the width; hidden is not drawn, such as the sky */
  draw({ scale, hidden }: { scale: number; hidden: Object3D[] }) {
    const { renderer } = this.input
    this.share.value = scale
    this.scenePass.setResolutionScale(scale)
    const before = { colour: renderer.getClearColor(new Color()).clone(), alpha: renderer.getClearAlpha(), shown: hidden.filter(({ visible }) => visible) }
    for (const object of before.shown) object.visible = false
    renderer.setClearColor('#000000', 0)
    drawQuad({ renderer, quad: this.isLit && this.lit ? this.lit : this.plain })
    renderer.setClearColor(before.colour, before.alpha)
    for (const object of before.shown) object.visible = true
  }

  /** Lets go of its pictures on the graphics chip */
  dispose() {
    this.scenePass.dispose()
    this.occlusion?.dispose()
    for (const material of [this.plain.material, this.lit?.material ?? []].flat()) material.dispose()
  }

  /** Without textures, scanned surfaces must not show the relief of their scan either */
  private pickNormal(builder: NodeBuilder): Node<'vec3'> {
    const { material, geometry } = builder
    if (Reflect.get(builder, 'shaderStage') !== 'fragment' || !material || !surfaceScans.has(material) || !geometry?.hasAttribute('normal')) return normalView
    const smooth = normalViewGeometry.mul(select(frontFacing, float(1), float(-1)))
    return select(this.mode.equal(numberOf('plain')), smooth, normalView)
  }

  /** Light from the scene, developed like the usual picture but not graded, with dark corners */
  private createLitQuad() {
    const { renderer, camera, environment } = this.input
    const seen = this.scenePass.getTextureNode('output')
    const depth = this.scenePass.getTextureNode('depth')
    const occlusion = ao(depth, depth, camera)
    // without normals it finds them from the depth; the typings leave that out
    Reflect.set(occlusion, 'normalNode', null)
    occlusion.radius.value = 1
    occlusion.scale.value = 1.25
    occlusion.resolutionScale = 0.5
    this.occlusion = occlusion
    const found = occlusion.getTextureNode()
    // the same four samples as in the usual picture, which cover the whole pattern of the noise
    const step = vec2(2).div(screenSize)
    const calm = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => found.sample(screenUV.add(step.mul(vec2(x, y)))).r).reduce((sum, one) => sum.add(one)).mul(0.25)
    const exposure = uniform(1).onRenderUpdate(() => renderer.toneMappingExposure)
    const photo = developPhoto(seen.rgb.mul(exposure).mul(mix(float(1), calm, environment.uniforms.occlusion)))
    const lit = renderOutput(vec4(photo, 1), NoToneMapping, SRGBColorSpace).rgb
    const surface = select(this.mode.equal(numberOf('occlusion')), vec3(calm), lit)
    return createQuad(vec4(mix(this.background, surface, seen.a), 1))
  }
}

function createQuad(colour: Node<'vec4'>) {
  const material = new NodeMaterial()
  material.name = 'Surface view'
  material.fragmentNode = colour
  material.depthTest = false
  material.depthWrite = false
  return new QuadMesh(material)
}
