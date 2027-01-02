import type { Node } from 'three/webgpu'
import { mx_noise_float, smoothstep } from 'three/tsl'

/** Share of weeds in the joints of the tram slabs, 0 to 1: bare stretches, broken lines and fuller tufts; at is a place on the ground */
export function createTramWeeds({ at }: { at: Node<'vec2'> }) {
  return smoothstep(-0.05, 0.5, mx_noise_float(at.mul(0.6)).mul(0.7).add(mx_noise_float(at.mul(2.7)).mul(0.65)).add(0.17))
}
