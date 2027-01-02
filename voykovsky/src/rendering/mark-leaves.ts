import { mrt, positionView, vec4, velocity } from 'three/tsl'
import { config } from '../config'

/** Lets followThin find leaves in the motion picture; a little nearer than they are, so that they win against their own depth */
export function markLeaves() {
  return config.thinLines.isFollowed ? mrt({ velocity: vec4(velocity, positionView.z.negate().reciprocal().mul(1.02), 1) }) : null
}
