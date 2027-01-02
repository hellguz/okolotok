import { float, Fn, If, mix, screenUV, sin, time, vec3 } from 'three/tsl'
import { findTone } from './find-tone'
import { leaveRoom } from './leave-room'
import type { LookSource } from './look-source'
import { pickColour } from './pick-colour'

/** Share of the palette on things close by, so that they belong to the same picture */
const nearby = 0.2
/** Brightness of the thin lights on the crest of a fold */
const satin = 0.32

/** The sky as a hanging cloth with slow folds and a satin shine; far things show through it */
export function addSilk({ picture, palette, far, direction, uniforms: { amount, size, strength, night } }: LookSource) {
  return Fn(() => {
    const colour = picture(screenUV).toVar()
    const tone = findTone({ colour, night }).toVar()
    const share = far().toVar()
    const [fold, shine] = [float(0).toVar(), float(0).toVar()]
    If(share.greaterThan(0.01), () => {
      const drift = time.mul(0.015)
      const place = direction().mul(vec3(1.6, 2.6, 1.6)).div(size).toVar()
      place.addAssign(sin(place.zxy.mul(1.3).add(vec3(drift, 1.1, 2.3))).mul(0.6))
      place.addAssign(sin(place.yzx.mul(2.1).add(vec3(0.4, drift, 4))).mul(0.3))
      const phase = place.x.add(place.y.mul(2.4)).add(place.z.mul(0.8)).mul(2.6).toVar()
      const [broad, narrow] = [sin(phase), sin(phase.mul(2.3).add(place.x.mul(3)))]
      const crest = broad.mul(0.5).add(0.5)
      const strengthHere = amount.mul(share).toVar()
      fold.assign(broad.mul(0.75).add(narrow.mul(0.25)).mul(strengthHere))
      shine.assign(crest.pow(48).add(narrow.mul(0.5).add(0.5).pow(40).mul(crest).mul(0.6)).mul(strengthHere).mul(satin))
    })
    const draped = colour.mul(fold.mul(0.3).add(1))
    const painted = pickColour({ palette, tone: leaveRoom({ tone, share }).add(fold.mul(0.42)) })
    return mix(draped, painted, strength.mul(mix(float(nearby), 1, share))).add(shine)
  })()
}
