import { BlendMode, NormalBlending, type Node } from 'three/webgpu'
import { mrt, positionView, step, vec4, velocity } from 'three/tsl'
import { config } from '../config'

/**
 * What see-through lines tell about themselves besides their colour. They leave no depth, so temporal upscaling would move them along with
 * whatever is behind them; followThin finds them by the third number, one over the distance to the camera.
 * Where they have less opacity than least, the motion of what is behind them stays.
 */
export function markThin({ opacity, least }: { opacity: Node<'float'>; least: number }) {
  // corners are darkened by what is behind the lines, which must not count for them
  const normal = vec4(0, 0, 1, 1)
  if (!config.thinLines.isFollowed) return mrt({ normal })
  const marked = mrt({ normal, velocity: vec4(velocity, positionView.z.negate().reciprocal(), step(least, opacity)) })
  marked.setBlendMode('velocity', new BlendMode(NormalBlending))
  return marked
}
