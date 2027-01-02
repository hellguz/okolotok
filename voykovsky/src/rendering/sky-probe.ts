import { Color, FloatType, MathUtils, NodeMaterial, QuadMesh, RenderTarget, Vector3, type Texture, type WebGPURenderer } from 'three/webgpu'
import { int, pmremTexture, uniformArray, uv, vec4 } from 'three/tsl'

/** Height above the horizon at which the haze takes its colour from the sky */
const hazeHeight = 0.03
/** Directions along the horizon, from the sun round to the side away from it, which mirrors the other way round */
const horizonAngles = [0, 45, 90, 135, 180].map((angle) => angle * MathUtils.DEG2RAD)

/** Reads the sky back from the graphics card: its light on level ground and its colour along the horizon */
export class SkyProbe {
  /** Mean radiance above, then the horizon from below the sun to opposite it in steps of 45 degrees */
  readonly colours = [new Color(), ...horizonAngles.map(() => new Color())]
  private directions = this.colours.map(() => new Vector3(0, 1, 0))
  private target = new RenderTarget(this.colours.length, 1, { type: FloatType, depthBuffer: false })
  private quad: QuadMesh
  private renderer: WebGPURenderer

  constructor({ renderer, surroundings }: { renderer: WebGPURenderer; surroundings: Texture }) {
    this.renderer = renderer
    const material = new NodeMaterial()
    const spot = int(uv().x.mul(this.colours.length))
    material.fragmentNode = vec4(pmremTexture(surroundings, uniformArray<'vec3'>(this.directions, 'vec3').element(spot), uniformArray<'float'>([1, ...horizonAngles.map(() => 0.12)], 'float').element(spot)).rgb, 1)
    this.quad = new QuadMesh(material)
  }

  /** Finds the colours of the surroundings, which takes a few steps, as the answer of the graphics chip comes later */
  *read(sun: Vector3): Generator<void, Color[]> {
    const [x, z] = [sun.x, sun.z].map((part) => part / Math.max(Math.hypot(sun.x, sun.z), 1e-6))
    for (const [i, angle] of horizonAngles.entries()) {
      const [along, across] = [Math.cos(angle), Math.sin(angle)]
      this.directions[i + 1].set(x * along - z * across, hazeHeight, z * along + x * across).normalize()
    }
    const { renderer, target, quad } = this
    const [previous, toneMapping] = [renderer.getRenderTarget(), renderer.toneMapping]
    renderer.setRenderTarget(target)
    quad.render(renderer)
    renderer.setRenderTarget(previous)
    renderer.toneMapping = toneMapping
    const answer: { pixels: ArrayLike<number> | undefined; error: unknown } = { pixels: undefined, error: undefined }
    renderer.readRenderTargetPixelsAsync(target, 0, 0, this.colours.length, 1).then((pixels) => (answer.pixels = pixels), (error) => (answer.error = error))
    while (!answer.pixels) {
      if (answer.error) throw answer.error
      yield
    }
    const { pixels } = answer
    return this.colours.map((_, i) => new Color(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]))
  }
}
