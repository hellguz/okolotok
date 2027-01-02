import type { Node } from 'three/webgpu'
import { exp, luminance, max, mix, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { StreetLamps } from '../rendering/street-lamps'
import { lightOfLamps } from './light-of-lamps'
import { lightOfNear } from './light-of-near'
import type { NearLights } from './near-lights'

/** Colours of the finished picture: drops by day, which gather light from the whole sky and so are paler than walls but not than the sky, and at night away from lamps, with how solid they look there */
const day = vec3(0.8, 0.82, 0.84)
const dark = vec4(0.5, 0.52, 0.57, 0.27)

/** Colour of drops at a place, and in w the share of their strength by day that they keep; for the vertex stage */
export function rainLight({ place, lamps, nearLights, environment }: { place: Node<'vec3'>; lamps: StreetLamps; nearLights: NearLights; environment: Environment }) {
  const lamplight = lightOfLamps({ place, lamps, environment }).add(lightOfNear({ place, nearLights, environment })).toVar()
  const bright = exp(luminance(lamplight).mul(-2)).oneMinus().toVar()
  const tint = lamplight.div(max(max(lamplight.r, lamplight.g), max(lamplight.b, 0.001)))
  const night = mix(dark, vec4(mix(tint, vec3(1), 0.35), 2), bright)
  const { daylight } = environment.uniforms
  // the sky still shines through drops when the ground is nearly dark
  return mix(night, vec4(day, 1), vec4(vec3(daylight.sqrt()), daylight.pow(0.35)))
}
