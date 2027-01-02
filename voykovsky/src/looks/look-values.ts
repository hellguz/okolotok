import { MathUtils, Vector2, type PerspectiveCamera } from 'three/webgpu'
import { screenUV, uniform, vec2, vec4 } from 'three/tsl'
import { createPaletteTexture } from './create-palette-texture'
import type { Look, LookSettings } from './looks'

/** Heights of the sun in degrees between which tones turn from day to night */
const [dayFrom, nightFrom] = [6, -5]

/** The numbers that a look reads while it is drawn */
export class LookValues {
  readonly settings: LookSettings
  readonly palette
  readonly uniforms
  private readonly look: Look
  private readonly camera: PerspectiveCamera
  /** Half the width and height that the eye sees at one metre */
  private readonly opening = uniform(new Vector2())

  constructor({ look, settings, camera }: { look: Look; settings: LookSettings; camera: PerspectiveCamera }) {
    this.look = look
    this.settings = settings
    this.camera = camera
    this.palette = createPaletteTexture(settings.colours)
    this.uniforms = { amount: uniform(settings.amount), size: uniform(1), strength: uniform(settings.strength), night: uniform(0), turned: uniform(new Vector2()) }
  }

  dispose() {
    this.palette.texture.dispose()
  }

  /** From the eye through the drawn pixel, in the world */
  findDirection() {
    const across = screenUV.mul(2).sub(1).mul(vec2(1, -1)).mul(this.opening)
    return uniform(this.camera.matrixWorld).mul(vec4(across, -1, 0)).xyz.normalize()
  }

  /** ratio is the number of pixels per point of the screen, elevation the height of the sun in degrees */
  update({ elevation, ratio, turned }: { elevation: number; ratio: number; turned?: Vector2 }) {
    const { settings, look, camera, uniforms } = this
    uniforms.amount.value = settings.amount
    uniforms.strength.value = settings.strength
    // whole pixels, or the pattern would beat against those of the screen
    uniforms.size.value = look.size?.isRelative ? settings.size : Math.max(1, Math.round(settings.size * ratio))
    uniforms.night.value = 1 - MathUtils.smoothstep(elevation, nightFrom, dayFrom)
    if (turned && look.isCarried) uniforms.turned.value.copy(turned)
    const half = Math.tan((camera.fov / 2) * MathUtils.DEG2RAD)
    this.opening.value.set(half * camera.aspect, half)
  }
}
