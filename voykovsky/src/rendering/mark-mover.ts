import { mrt, vec4, velocity } from 'three/tsl'
import { config } from '../config'

/** Lets forgetMovers find moving things in the motion picture; the third number is the nearness of leaves and thin lines, which is never below 0 */
export function markMover() {
  return config.picture.forgetsMovers ? mrt({ velocity: vec4(velocity, -1, 1) }) : null
}
