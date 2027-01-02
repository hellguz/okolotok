import type { Node } from 'three/webgpu'
import { float, mix, mx_noise_float, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres across a gust */
const width = 9
/** Share of the wind that is left close to the ground */
const nearGround = 0.75

/** Strength of the gust at a place, 0-1, and the wind there in metres per second; along is the place minus the metres that the wind has blown so far */
export function findGust({ environment, along }: { environment: Environment; along: Node<'vec2'> }) {
  const { wind, gusts } = environment.uniforms
  const gust = smoothstep(-0.05, 0.55, mx_noise_float(along.div(width))).toVar()
  return { gust, speed: wind.mul(nearGround).mul(mix(float(1), gust.mul(1.9).add(0.35), gusts)).toVar() }
}
