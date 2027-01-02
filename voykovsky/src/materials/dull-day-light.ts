import type { Node } from 'three/webgpu'
import { float } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** Light of a closed cover on snow that leans, against level snow: least where it turns away from the brightest part of the sky, which is above and a little on the side of the sun. Aside is how far the snow leans to the east and south, lost what it has lost of facing up. 1 in sunshine and at night */
export function dullDayLight({ environment, aside, lost }: { environment: Environment; aside: Node<'vec2'>; lost: Node<'float'> }): Node<'float'> {
  const { dullDay, sunHeading } = environment.uniforms
  const { steep, side } = config.dullSnow
  return aside.dot(sunHeading).mul(side).sub(lost.mul(steep)).clamp(-0.6, 0.25).mul(dullDay).add(float(1))
}
