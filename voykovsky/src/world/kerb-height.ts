import place from 'place-data'
import { MathUtils } from 'three/webgpu'
import type { Area, Point2 } from './area'

export const curbHalf = place.ground.stoneKerbs?.halfWidth ?? 0.075
/** Lawns and pavements slope down behind the kerb over this many metres, from just below its top to just below the ground */
export const verge = { width: 1.1, below: 0.005, end: -0.02 }
const curbHeight = 0.13
/** Height of kerbs that lie level with the road, enough to keep their tops out of it */
const sunkHeight = 0.012
/** Height of a lowered kerb, and where the slope down to it ends and begins in metres from the middle of a crossing */
export const ramp = { height: 0.02, near: 1.5, far: 2.6 }

/** Height of the kerb at a place on it, in metres above the ground; it is lowered at crossings */
export function kerbHeight(area: Area, [x, z]: Point2) {
  // asked for a million times while the page starts
  for (const sunk of area.sunkKerbs ?? []) {
    const dx = x - sunk[0]
    const dz = z - sunk[1]
    if (dx * dx + dz * dz < sunk[2] * sunk[2]) return sunkHeight
  }
  let reach = ramp.far
  for (const middle of area.street.ramps) {
    const dx = Math.abs(x - middle[0])
    const dz = Math.abs(z - middle[1])
    if (dx < reach && dz < reach) reach = Math.min(reach, Math.hypot(dx, dz))
  }
  return MathUtils.mapLinear(Math.max(reach, ramp.near), ramp.near, ramp.far, ramp.height, curbHeight)
}
