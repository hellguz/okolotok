import type { Node } from 'three/webgpu'
import { cos, mx_noise_float, sin, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { blownWay } from './blown-way'
import { findGust } from './find-gust'

/** Metres across a whirl in a gust */
const whirlWidth = 2.6

interface BreezeInput {
  environment: Environment
  spot: Node<'vec2'>
  /** Seconds, in which the whirls change */
  clock: Node<'float'>
}

/** Wind near the ground at a place in metres per second, with gusts that travel along with it and whirls inside them */
export function findBreeze({ environment, spot, clock }: BreezeInput) {
  const { gusts, windDirection } = environment.uniforms
  const along = spot.sub(blownWay)
  const { gust, speed } = findGust({ environment, along })
  const whirl = vec3(along.div(whirlWidth), clock.mul(0.35))
  const heading = windDirection.add(mx_noise_float(whirl).mul(gusts.mul(2.4).add(0.5))).toVar()
  return { velocity: vec2(cos(heading), sin(heading)).mul(speed).toVar(), speed, gust, updraft: mx_noise_float(whirl.add(vec3(31, 7, 0))).mul(speed).mul(0.6).toVar() }
}
