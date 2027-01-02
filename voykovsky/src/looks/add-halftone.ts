import type { Node } from 'three/webgpu'
import { cos, luminance, mix, screenCoordinate, screenUV, vec2, vec3 } from 'three/tsl'
import type { LookSource } from './look-source'
import { paintTones } from './paint-tones'

const paper = vec3(0.97, 0.945, 0.89)
/** Tone of the paper and of solid ink */
const [paperTone, inkTone] = [0.945, 0.17]
/** Above 1 there is less ink than the picture asks for, as cream paper needs to breathe */
const lighter = 1.25

/** Round ink dots on cream paper, larger where the picture is darker, until they join and leave round holes */
export function addHalftone(source: LookSource) {
  const { picture, uniforms: { amount, size, turned } } = source
  const colour = paintTones({ source, colour: picture(screenUV) }).toVar()
  const cover = luminance(colour).sub(paperTone).div(inkTone - paperTone).clamp().toVar()
  const at = screenCoordinate.xy.add(turned)
  // rows at 45 degrees are the least noticeable
  const place = vec2(at.x.add(at.y), at.x.sub(at.y)).mul(Math.SQRT1_2 * 2 * Math.PI).div(size)
  const hill = cos(place.x).add(cos(place.y)).mul(0.25).add(0.5)
  const ink = findHeight(cover.pow(lighter)).add(hill).sub(1).mul(size.div(2.2)).add(0.5).clamp()
  // without the paper that shines through between the dots
  const inkColour = colour.sub(paper.mul(cover.oneMinus())).div(cover.max(0.12)).clamp()
  return mix(colour, mix(paper, inkColour, ink), amount)
}

/** Height at which the hills have to be cut so that dots or holes cover the wanted share */
function findHeight(cover: Node<'float'>) {
  const small = cover.min(cover.oneMinus())
  const height = small.mul(small.mul(-4.283).add(Math.PI))
  return cover.lessThan(0.5).select(height, height.oneMinus())
}
