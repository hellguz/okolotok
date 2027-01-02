import { MathUtils, type Node, type WebGPURenderer } from 'three/webgpu'
import { max, mix, uniform, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** The light that a lens scatters around everything truly bright: sun, lamps, wet roads against the light, and glints in snow. White walls, clouds and snow stay below it. With hasGlints the alpha of the picture is the share of a pixel that is a glint; without the dark corners nothing writes it, and it is 1 everywhere */
export function createPhotoGlow({ picture, renderer, environment, hasGlints }: { picture: Node<'vec4'>; renderer: WebGPURenderer; environment: Environment; hasGlints: boolean }) {
  const { from, fromAtNight, most, mostAtNight, strength, strengthAtNight, radius, inRain, inHaze } = config.glow
  const { daylight, rain, snowfall, weatherHaze, mist } = environment.uniforms
  const exposure = uniform(1).onRenderUpdate(() => renderer.toneMappingExposure)
  // drops and mist in the air scatter light as well
  const scattered = uniform(strength).onRenderUpdate(() => MathUtils.lerp(strengthAtNight, strength, daylight.value) * (1 + inRain * Math.max(rain.value, snowfall.value) + inHaze * Math.min(weatherHaze.value * 60 + mist.value * 0.15, 1)))
  const glow = bloom(picture, 1, radius, 0)
  glow.strength = scattered
  glow.highPassFn = () => vec4(findBright({ picture, exposure, hasGlints, from: mix(fromAtNight, from, daylight), most: mix(mostAtNight, most, daylight) }), 1)
  return glow
}

/** Only what outshines white, growing softly from there, so that nothing starts to glow all at once */
function findBright({ picture, exposure, hasGlints, from, most }: { picture: Node<'vec4'>; exposure: Node<'float'>; hasGlints: boolean; from: Node<'float'>; most: Node<'float'> }) {
  const { softness, glints } = config.glow
  const seen = picture.toVar()
  const peak = max(seen.r, seen.g, seen.b, 1e-6).toVar()
  const above = peak.mul(exposure).sub(from).max(0).toVar()
  const grown = above.mul(above).div(above.add(softness)).toVar()
  // the disc of the sun is so bright that it would veil the whole picture
  const light = grown.div(grown.div(most).add(1))
  // a glint is smaller than a pixel, so its true brightness is lost in the picture and given back here
  return seen.rgb.div(peak).mul(hasGlints ? light.add(seen.a.mul(glints)) : light).div(exposure)
}
