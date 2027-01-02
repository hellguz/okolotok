import type { Node } from 'three/webgpu'
import { float, Fn, If, mix, screenUV, sin, time, vec3 } from 'three/tsl'
import { findTone } from './find-tone'
import { leaveRoom } from './leave-room'
import type { LookSource } from './look-source'
import { pickColour } from './pick-colour'

/** Rounds of stirring; each adds finer curls */
const rounds = 6
/** Share of the palette on things close by, so that they belong to the same picture */
const nearby = 0.2

/** Billowing smoke in the sky and between far things; it hangs in the world, not on the screen */
export function addSmoke({ picture, palette, far, direction, uniforms: { amount, size, strength, night } }: LookSource) {
  return Fn(() => {
    const colour = picture(screenUV).toVar()
    const tone = findTone({ colour, night }).toVar()
    const share = far().toVar()
    const billow = float(0).toVar()
    // most of the picture is close by and needs no smoke
    If(share.greaterThan(0.01), () => {
      billow.assign(stir(direction().mul(vec3(4.2, 6.4, 4.2)).div(size)).mul(amount).mul(share))
    })
    const smoky = colour.mul(billow.mul(0.5).add(1))
    return mix(smoky, pickColour({ palette, tone: leaveRoom({ tone, share }).add(billow.mul(0.5)) }), strength.mul(mix(float(nearby), 1, share)))
  })()
}

/** Density from -1 to 1 */
function stir(start: Node<'vec3'>) {
  const place = start.add(vec3(0, time.mul(-0.012), time.mul(0.02))).toVar()
  let fineness = 1
  for (let round = 0; round < rounds; round++) {
    place.addAssign(sin(place.yzx.mul(fineness).add(round * 1.7)).mul(1.05 / fineness))
    fineness *= 1.75
  }
  // folded waves have soft bellies and sharp seams, as billows do
  return sin(place.x.add(place.y)).abs().add(sin(place.z.mul(1.3).sub(place.y)).abs()).sub(1.1)
}
