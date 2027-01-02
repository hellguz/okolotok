import type { Node } from 'three/webgpu'
import { cameraPosition, If, int, max, positionWorld, smoothstep, texture, vec2, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { config } from '../config'

/** Metres before the edge of the picture in which prints fade out */
const fading = 2.5
/** Radians that a drawn pixel covers, and metres to which the two reads of a flat look are pulled apart at most */
const pixelAngle = 0.0013
const widest = 0.07

/** Prints at a place: slope to the east and south, height (-0.5 the bottom of a deep one, above 0 the rim), all times the last value, the share that is pressed. One comparison where there are none, two reads near them */
export function readPrints({ environment, at }: { environment: Environment; at: Node<'vec2'> }) {
  const { target, middle, reach, isUsed } = environment.cover.prints
  const found = vec4(0).toVar()
  if (!config.prints.isOn) return found
  const away = at.sub(middle).toVar()
  const inside = max(away.x.abs(), away.y.abs()).negate().add(reach).toVar()
  If(isUsed.greaterThan(0).and(inside.greaterThan(0)), () => {
    // from afar a pixel is long and thin on the ground, and one read would flicker
    const ray = positionWorld.sub(cameraPosition).toVar()
    const flat = max(ray.xz.length(), 0.01)
    const long = ray.dot(ray).div(max(ray.y.abs(), 0.2)).mul(pixelAngle * 0.25).min(widest)
    const apart = ray.xz.div(flat).mul(long).div(reach * 2).toVar()
    const place = away.div(reach * 2).add(vec2(0.5)).toVar()
    const read = texture(target.texture, place.add(apart)).level(int(0)).toVar()
    read.addAssign(texture(target.texture, place.sub(apart)).level(int(0)))
    read.mulAssign(0.5)
    const share = smoothstep(0, fading, inside)
    found.assign(vec4(read.rg.sub(read.a.mul(0.5)).mul(2), read.b.sub(read.a.mul(0.5)), read.a).mul(share))
  })
  return found
}
