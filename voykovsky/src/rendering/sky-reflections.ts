import { BackSide, Box3, BoxGeometry, Color, CubeCamera, CubeRenderTarget, HalfFloatType, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, MeshBasicNodeMaterial, NoBlending, NodeMaterial, PMREMGenerator, Scene, SphereGeometry, Vector3, type Texture, type WebGPURenderer } from 'three/webgpu'
import { cubeTexture, positionWorldDirection, uniform, uniformCubeTexture, vec4 } from 'three/tsl'
import type { createSky } from './create-sky'

/** Side in pixels of the kept pictures; the sharpest level, twice as wide, is always drawn anew */
const keptSide = 128
const black = new Color(0)

/**
 * What surfaces reflect: the sky without the sun, which is already a light of its own, and the ground below.
 * Blurring it is slow, so blurred skies are kept for some hours and mixed for those in between; as light only adds up, the ground comes on top as a share of its colour.
 */
export class SkyReflections {
  /** Blurred sky above black ground, as capture() has left it */
  readonly captured: Texture
  private renderer: WebGPURenderer
  private sky: ReturnType<typeof createSky>
  private ground: Mesh<SphereGeometry, MeshBasicNodeMaterial>
  private surroundings = new Scene()
  private generator: PMREMGenerator
  private capturedTarget: ReturnType<PMREMGenerator['fromScene']>
  private shownTarget: ReturnType<PMREMGenerator['fromScene']>
  private groundShare: CubeRenderTarget
  private sharpCamera: CubeCamera
  private mixer = new Scene()
  private mixCamera: CubeCamera
  private before: ReturnType<typeof uniformCubeTexture>
  private after: ReturnType<typeof uniformCubeTexture>
  private weights = [uniform(1), uniform(0)]
  private groundColour = uniform(new Vector3())
  private level = uniform(0)

  constructor({ renderer, sky }: { renderer: WebGPURenderer; sky: ReturnType<typeof createSky> }) {
    this.renderer = renderer
    this.sky = sky
    this.ground = new Mesh(new SphereGeometry(50, 48, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new MeshBasicNodeMaterial({ side: BackSide }))
    // the sharp level has no depth, so the order decides that the ground covers the sky
    this.ground.renderOrder = 1
    this.surroundings.background = black
    this.surroundings.add(sky.mesh, this.ground)
    this.generator = new PMREMGenerator(renderer)
    this.capturedTarget = this.generator.fromScene(this.surroundings)
    this.shownTarget = this.generator.fromScene(this.surroundings)
    this.captured = this.capturedTarget.texture
    this.groundShare = createKept(this.levels)
    // plain texture nodes that start with the same picture would stay one for ever
    this.before = uniformCubeTexture(this.groundShare.texture)
    this.after = uniformCubeTexture(this.groundShare.texture)
    this.sharpCamera = new CubeCamera(0.1, 5000, this.shownTarget)
    this.mixCamera = new CubeCamera(1, 10, this.shownTarget)
    this.mixer.add(new Mesh(new BoxGeometry(5, 5, 5), this.createMixture()))
  }

  /** The picture for the materials, which stays the same object */
  get shown() {
    return this.shownTarget.texture
  }

  /** Blurs the sky as it is now; the caller disposes the picture */
  capture() {
    this.ground.material.color.setScalar(0)
    this.captureScene()
    return this.keep(createKept(this.levels))
  }

  /** Finds which share of every reflection is ground; call once before show() */
  captureGround() {
    this.sky.mesh.visible = false
    this.ground.material.color.setScalar(1)
    this.captureScene()
    this.sky.mesh.visible = true
    this.keep(this.groundShare)
  }

  /** Shows the sky as it is now, its blurred levels mixed from kept ones, above ground that sends this light */
  show({ pictures: [before, after], weights, ground }: { pictures: CubeRenderTarget[]; weights: number[]; ground: Color }) {
    const { renderer } = this
    const { autoClear } = renderer
    renderer.autoClear = true
    this.ground.material.color.copy(ground)
    this.sharpCamera.update(renderer, this.surroundings)
    this.before.value = before.texture
    this.after.value = after.texture
    for (const [i, weight] of this.weights.entries()) weight.value = weights[i]
    this.groundColour.value.setFromColor(ground)
    for (let level = 1; level <= this.levels; level++) {
      this.level.value = level - 1
      this.mixCamera.activeMipmapLevel = level
      this.mixCamera.update(renderer, this.mixer)
    }
    renderer.autoClear = autoClear
  }

  /** Blurred levels below the sharp one */
  private get levels() {
    return this.captured.mipmaps.length - 1
  }

  private captureScene() {
    this.generator.fromScene(this.surroundings, 0, 0.1, 5000, { renderTarget: this.capturedTarget })
  }

  private keep(kept: CubeRenderTarget) {
    this.renderer.initRenderTarget(kept)
    for (let level = 0; level < this.levels; level++) {
      const side = keptSide >> level
      this.renderer.copyTextureToTexture(this.captured, kept.texture, new Box3(new Vector3(), new Vector3(side, side, 6)), null, level + 1, level)
    }
    return kept
  }

  private createMixture() {
    const { before, after, weights, groundColour, level, groundShare } = this
    const material = new NodeMaterial()
    Object.assign(material, { side: BackSide, depthTest: false, depthWrite: false, blending: NoBlending })
    const [skyBefore, skyAfter, share] = [before, after, cubeTexture(groundShare.texture)].map((node) => node.sample(positionWorldDirection).level(level).rgb)
    material.fragmentNode = vec4(skyBefore.mul(weights[0]).add(skyAfter.mul(weights[1])).add(share.mul(groundColour)), 1)
    return material
  }
}

function createKept(levels: number) {
  const kept = new CubeRenderTarget(keptSide, { minFilter: LinearMipmapLinearFilter, generateMipmaps: false, type: HalfFloatType, colorSpace: LinearSRGBColorSpace, depthBuffer: false })
  // the typings only know mipmaps that bring their pixels along
  Reflect.set(kept.texture, 'mipmaps', Array.from({ length: levels }, (_, level) => ({ width: keptSide >> level, height: keptSide >> level })))
  return kept
}
