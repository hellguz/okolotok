import type { Node } from 'three/webgpu'
import { float, floor, fract, fwidth, max, min, mix, mod, mx_cell_noise_float, mx_noise_float, positionWorld, smoothstep, vec2 } from 'three/tsl'

/** Metres of one stone along and across the rows, and half the width of a joint */
const [stoneLong, stoneWide, joint] = [0.2, 0.1, 0.004]

/** Light of small concrete stones in running bond around 1: stones that differ a little, sandy joints up close, and stains of years of boots. turn is the direction of the rows in radians */
export function layBricks({ turn }: { turn: number }): Node<'float'> {
  const { x, z } = positionWorld
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const at = vec2(x.mul(cos).sub(z.mul(sin)), z.mul(cos).add(x.mul(sin)))
  const row = floor(at.y.div(stoneWide))
  const place = vec2(at.x.div(stoneLong).add(mod(row, 2).mul(0.5)), at.y.div(stoneWide))
  const edge = min(fract(place).x.sub(0.5).abs().oneMinus().sub(0.5).mul(stoneLong), fract(place).y.sub(0.5).abs().oneMinus().sub(0.5).mul(stoneWide))
  const blur = max(fwidth(at.x), fwidth(at.y)).toVar()
  const nearness = smoothstep(0.05, 0.012, blur)
  const isJoint = smoothstep(blur.add(joint), float(joint * 0.5), edge).mul(nearness).mul(float(joint).div(max(blur, joint)).pow(0.6))
  const stone = mix(float(1), mx_cell_noise_float(floor(place)).mul(0.26).add(0.87), smoothstep(0.12, 0.03, blur))
  const stains = mx_noise_float(positionWorld.xz.mul(0.35)).mul(0.16).add(mx_noise_float(positionWorld.xz.mul(1.7)).mul(0.1)).add(1)
  return stone.mul(stains).mul(isJoint.mul(-0.5).add(1))
}
