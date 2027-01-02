import type { Node } from 'three/webgpu'
import { exp2, float, max, min, vec2, vec3 } from 'three/tsl'

/** Most that the four neighbours may count against a pixel */
const limit = 0.1875

/** The sharpening of SharpenNode of three.js 0.188 (RCAS of FidelityFX) as a part of another step, so that it needs no picture of its own; at is the pixel, and 2 is no sharpening and 0 the strongest */
export function sharpenTones({ read, at, sharpness }: { read: (at: Node<'vec2'>) => Node<'vec3'>; at: Node<'vec2'>; sharpness: Node<'float'> }) {
  const middle = read(at).toVar()
  const [above, left, right, below] = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([x, y]) => read(at.add(vec2(x, y))).toVar())
  const lowest = min(min(above, left), min(right, below)).toVar()
  const highest = max(max(above, left), max(right, below)).toVar()
  // as much as the contrast around bears without leaving black to white
  const toBlack = min(lowest, middle).div(highest.mul(4))
  const toWhite = vec3(1).sub(max(highest, middle)).div(lowest.mul(4).sub(4))
  const each = max(toBlack.negate(), toWhite).toVar()
  const share = max(float(-limit), min(max(each.r, each.g, each.b), float(0))).mul(exp2(sharpness.negate())).toVar()
  return above.add(left).add(right).add(below).mul(share).add(middle).div(share.mul(4).add(1))
}
