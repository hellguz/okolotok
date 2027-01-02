import { mix, screenCoordinate, screenSize, screenUV, smoothstep, vec2 } from 'three/tsl'
import type { LookSource } from './look-source'
import { paintTones } from './paint-tones'

/** How much wider than itself the strip behind each rib is, at full bending */
const widest = 5
/** Light on one flank of a rib and shade on the other, and the dark line between two ribs */
const [flank, seam] = [0.16, 0.3]

/** Upright glass ribs, each a lens that squeezes a wider strip of the picture into itself */
export function addGlass(source: LookSource) {
  const { picture, uniforms: { amount, size } } = source
  const across = screenCoordinate.x.div(size)
  const inside = across.fract().sub(0.5).toVar()
  const middle = across.floor().add(0.5)
  // bends little in the middle of a rib and strongly at its flanks
  const bend = inside.mul(amount.mul(inside.mul(inside)).mul(4 * widest).add(1)).toVar()
  const slope = amount.mul(inside.mul(inside)).mul(12 * widest).add(1)
  // three samples across what one pixel covers, as flanks show the picture narrowed
  const apart = slope.div(3).div(screenSize.x)
  const at = vec2(middle.add(bend).mul(size).div(screenSize.x), screenUV.y).toVar()
  const colour = picture(at).add(picture(at.sub(vec2(apart, 0)))).add(picture(at.add(vec2(apart, 0)))).div(3)
  const edge = smoothstep(0.34, 0.5, inside.abs())
  const light = inside.mul(-2 * flank).add(1).sub(edge.mul(seam)).toVar()
  return paintTones({ source, colour: colour.mul(mix(1, light, amount.mul(1.5).min(1))) })
}
