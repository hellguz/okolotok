import { MathUtils, type Color, type Vector3, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { AmbientLight } from './create-ambient-light'
import { lightFade } from './light-fade'
import type { SkyProbe } from './sky-probe'

/** Mean light on ground and walls in the open for which config.adaptation.exposure is meant, a clear summer afternoon */
const usualLight = 8.4
/** Eyes and cameras give back most, but not all, of the light lost towards dusk */
const recovery = 0.82
/** A sunset is left darker than noon, or it would lose its colours */
const sunsetDimming = 0.4
/** What a picture of a clear low sun gets back, as the sky beside the sun is held back and lights the ground less */
const groundGain = 0.12
/** Share of the light under a lamp that counts, and what lit houses and streets add everywhere */
const lampShare = 0.25
const cityLight = 0.08
/** Heights of the sun between which eyes get used to lamplight, earlier than the lamps are at their brightest: otherwise the picture is lightest between day and lamplight */
const dusk = { from: 1, to: -4 }

/** Opens the aperture in shady places and at dusk, as eyes and cameras do */
export class EyeAdaptation {
  private renderer: WebGPURenderer
  private environment: Environment
  private probe: SkyProbe
  private lightAhead: AmbientLight['lightAhead']
  private lampLightAt: (position: Vector3) => number
  private exposure = 0
  /** The exposure that the last picture was on its way to */
  private aim = 0
  private hasNewLight = false
  /** Light on everything in view against open ground and walls, for the checking scripts */
  level = 1

  constructor({ renderer, environment, probe, lightAhead, lampLightAt }: { renderer: WebGPURenderer; environment: Environment; probe: SkyProbe; lightAhead: AmbientLight['lightAhead']; lampLightAt: (position: Vector3) => number }) {
    this.renderer = renderer
    this.environment = environment
    this.probe = probe
    this.lightAhead = lightAhead
    this.lampLightAt = lampLightAt
  }

  /** Call when the light itself has changed: the next picture is exposed for that at once, while the way from shade into the sun stays gradual */
  jump() {
    this.hasNewLight = true
  }

  update({ position, ahead, seconds }: { position: Vector3; ahead: Vector3; seconds: number }) {
    const { exposure, exposureAtNight, overcast, most, speed, onSnow, onSnowAtNight, inBadWeather, inBadWeatherAtNight, underSnowClouds, underSnowCloudsAtNight } = config.adaptation
    const { settings, sunLight, sunDirection, uniforms } = this.environment
    // walls and trunks count as well as the ground: a low sun still lights them fully
    const facing = Math.max(sunDirection.y, 0) * 0.6 + Math.hypot(sunDirection.x, sunDirection.z) * 0.5
    const [sun, sky] = [brightness(sunLight), brightness(this.probe.colours[0]) * Math.PI]
    const daylight = sun * facing + sky
    this.level = this.lightAhead({ position, ahead, sun, sky }) / Math.max(daylight, 1e-6)
    const lamplight = this.findLampShare() * (this.lampLightAt(position) * lampShare + cityLight)
    const inShade = Math.min(Math.max(this.level, 0.01) ** -settings.shadeAdaptation, most)
    // lamps, not open sky, decide how light a place is at night
    const local = 1 + ((inShade - 1) * daylight) / (daylight + lamplight)
    const usual = MathUtils.lerp(exposureAtNight, exposure, uniforms.daylight.value)
    const { snowCover, wetness } = uniforms
    // the light that snow adds is left out of the measured light, or the eyes would take it away again
    const onGround = MathUtils.lerp(1, MathUtils.lerp(onSnowAtNight, onSnow, uniforms.daylight.value), snowCover.value)
    const glare = onGround * MathUtils.lerp(1, MathUtils.lerp(MathUtils.lerp(inBadWeatherAtNight, inBadWeather, uniforms.daylight.value), MathUtils.lerp(underSnowCloudsAtNight, underSnowClouds, uniforms.daylight.value), snowCover.value), this.environment.overcast * Math.max(snowCover.value, wetness.value))
    const target = usual * glare * (1 + (overcast - 1) * this.environment.overcast * uniforms.daylight.value) * settings.exposure * (usualLight / (daylight + lamplight)) ** recovery * local * (1 + groundGain * this.environment.dimsSky) * (1 - sunsetDimming * uniforms.twilight.value * (1 - Math.min(uniforms.lamps.value, 1)))
    lightFade.update()
    if (this.hasNewLight) {
      const change = this.aim > 0 ? target / this.aim : 1
      this.exposure *= change
      lightFade.start({ gain: 1 / change, environment: this.environment })
    }
    this.hasNewLight = false
    this.aim = target
    // the first picture starts adapted
    this.exposure = this.exposure === 0 ? target : this.exposure + (target - this.exposure) * (1 - Math.exp(-seconds * speed))
    this.renderer.toneMappingExposure = this.exposure
  }

  /** How much lamplight counts, from none to all */
  private findLampShare() {
    const { settings, elevation, uniforms } = this.environment
    if (settings.lamps !== 'automatic') return uniforms.lamps.value
    return Math.max(uniforms.lamps.value, settings.lampStrength * (1 - MathUtils.smoothstep(elevation, dusk.to, dusk.from)))
  }
}

function brightness({ r, g, b }: Color) {
  return r * 0.2126 + g * 0.7152 + b * 0.0722
}
