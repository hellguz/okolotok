import type { Node } from 'three/webgpu'
import { mx_noise_float, vec2 } from 'three/tsl'

/** Metres by which the baked edge of bare soil wanders, and how often */
const strength = 0.55
const pitch = 0.95

/** Where to read the soil mask for a place on the ground: shifted unevenly, so the soil around trunks is a ragged patch and no circle */
export function createSoilEdge({ at }: { at: Node<'vec2'> }) {
  const east = mx_noise_float(at.mul(pitch).add(17))
  const south = mx_noise_float(at.mul(pitch).add(61))
  return at.add(vec2(east, south).mul(strength))
}
