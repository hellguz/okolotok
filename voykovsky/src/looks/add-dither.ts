import type { Node } from 'three/webgpu'
import { float, int, mix, screenCoordinate, screenSize, smoothstep, vec2, vec3 } from 'three/tsl'
import { findTone } from './find-tone'
import type { LookSource } from './look-source'
import { pickColour } from './pick-colour'

/** Steps of each natural colour channel */
const channelSteps = 4
/** Share of a step in which a dot fades instead of flipping, which keeps dots calm when the picture shimmers */
const calm = 0.07

/** Square dots in a fixed order that mix the five colours; every dot has one colour */
export function addDither({ picture, palette, uniforms: { amount, size, strength, night, turned } }: LookSource) {
  const cell = screenCoordinate.xy.add(turned).div(size).floor().toVar()
  const middle = cell.add(0.5).mul(size).sub(turned)
  const reach = size.div(4)
  // four smooth samples cover the whole dot, so that thin twigs do not blink
  const taps = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => picture(middle.add(vec2(x, y).mul(reach)).div(screenSize)))
  const colour = taps[0].add(taps[1]).add(taps[2]).add(taps[3]).mul(0.25).toVar()
  const order = mix(float(0.5), findOrder(cell), amount).toVar()
  const painted = pickColour({ palette, tone: findStep({ value: vec3(findTone({ colour, night }).mul(4)), order }).x.div(4) })
  const natural = findStep({ value: colour.mul(channelSteps), order }).div(channelSteps)
  return mix(natural, painted, strength)
}

/** Rounds up or down, whichever is closer after adding the place in the order */
function findStep({ value, order }: { value: Node<'vec3'>; order: Node<'float'> }) {
  const low = value.floor()
  return low.add(smoothstep(vec3(order.sub(calm)), vec3(order.add(calm)), value.sub(low)))
}

/** Place of a dot in the 4 x 4 order of Bayer, from 0 to 1 */
function findOrder(cell: Node<'vec2'>) {
  const [x, y] = [int(cell.x), int(cell.y)]
  const both = x.bitXor(y)
  const place = both.bitAnd(1).mul(8).add(y.bitAnd(1).mul(4)).add(both.shiftRight(1).bitAnd(1).mul(2)).add(y.shiftRight(1).bitAnd(1))
  return float(place).add(0.5).div(16)
}
