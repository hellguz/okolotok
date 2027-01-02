import { float, hash, int, mix, screenCoordinate, screenUV, uint } from 'three/tsl'
import { findTone } from './find-tone'
import type { LookSource } from './look-source'
import { pickColour } from './pick-colour'

/** Strength of the grain at full amount: on tones before they become colours, and on the picture itself */
const [onTones, onPicture] = [0.42, 0.3]
/** Share of the grain left in the middle of a colour, where nothing changes into something else */
const inFlat = 0.3

/** Fine sand that is thickest where one colour turns into the next */
export function addGrain({ picture, palette, uniforms: { amount, size, strength, night, turned } }: LookSource) {
  const colour = picture(screenUV).toVar()
  const cell = screenCoordinate.xy.add(turned).div(size).floor()
  const first = hash(uint(int(cell.x).add(int(cell.y).mul(7919))))
  const second = hash(uint(int(cell.y).add(int(cell.x).mul(6271))))
  // two throws make strong grains rarer than faint ones
  const sand = first.add(second).sub(1).toVar()
  const tone = findTone({ colour, night }).toVar()
  const change = tone.mul(4).fract().mul(2).sub(1).abs().oneMinus()
  const strewn = sand.mul(amount).mul(mix(float(inFlat), 1, change)).toVar()
  const middle = tone.mul(tone.oneMinus()).mul(4)
  const grained = colour.add(strewn.mul(onPicture).mul(middle.add(0.25)))
  return mix(grained, pickColour({ palette, tone: tone.add(strewn.mul(onTones)) }), strength)
}
