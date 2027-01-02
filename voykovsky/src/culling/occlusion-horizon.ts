import type { Occluder } from './find-occluders'

/** Directions around the eye, and how many steps of the skyline each one can hold */
const [binCount, mostSteps] = [2048, 8]
const binAngle = (Math.PI * 2) / binCount
const shrink = Math.cos(binAngle)
/** Nothing this close to the eye is ever taken as hidden */
const closest = 1

/**
 * Skyline of the houses around the eye. Every direction holds the walls that rise above the ones before them,
 * as pairs of distance and steepness; whatever stays behind and below one of them cannot be seen.
 * Made anew when the eye has moved, it answers for thousands of objects in a fraction of a millisecond.
 */
export class OcclusionHorizon {
  private readonly occluders: Occluder[]
  private readonly counts = new Uint8Array(binCount)
  /** Distance and steepness of every step, both growing from step to step */
  private readonly distances = new Float32Array(binCount * mostSteps)
  private readonly slopes = new Float32Array(binCount * mostSteps)
  private x = Infinity
  private y = 0
  private z = 0

  constructor(occluders: Occluder[]) {
    this.occluders = occluders
  }

  /** Looks around from a new place */
  look({ x, y, z }: { x: number; y: number; z: number }) {
    Object.assign(this, { x, y, z })
    this.counts.fill(0)
    for (const occluder of this.occluders) this.addOccluder(occluder)
  }

  /** True when an upright cylinder from the ground to top is behind houses all the way around */
  hidesCylinder({ x, z, radius, top }: { x: number; z: number; radius: number; top: number }) {
    const [dx, dz] = [x - this.x, z - this.z]
    const distance = Math.hypot(dx, dz)
    if (distance <= radius + closest) return false
    const half = Math.asin(radius / distance)
    const middle = Math.atan2(dz, dx)
    return this.hides({ from: middle - half, to: middle + half, near: distance - radius, far: distance + radius, top })
  }

  /** The same for a box along the axes */
  hidesBox({ west, east, north, south, top }: { west: number; east: number; north: number; south: number; top: number }) {
    const near = Math.hypot(Math.max(west - this.x, 0, this.x - east), Math.max(north - this.z, 0, this.z - south))
    if (near <= closest) return false
    const [middleX, middleZ] = [(west + east) / 2 - this.x, (north + south) / 2 - this.z]
    const middle = Math.atan2(middleZ, middleX)
    let [from, to, far] = [0, 0, 0]
    for (let i = 0; i < 4; i++) {
      const [dx, dz] = [(i & 1 ? east : west) - this.x, (i & 2 ? south : north) - this.z]
      // turned so that the middle of the box is straight ahead
      const angle = Math.atan2(dz * middleX - dx * middleZ, dx * middleX + dz * middleZ)
      from = Math.min(from, angle)
      to = Math.max(to, angle)
      far = Math.max(far, Math.hypot(dx, dz))
    }
    return this.hides({ from: middle + from, to: middle + to, near, far, top })
  }

  private hides({ from, to, near, far, top }: { from: number; to: number; near: number; far: number; top: number }) {
    const rise = top - this.y
    const slope = rise > 0 ? rise / near : rise / far
    const last = Math.floor(to / binAngle)
    for (let i = Math.floor(from / binAngle); i <= last; i++) if (!this.isBlocked({ bin: ((i % binCount) + binCount) % binCount, near, slope })) return false
    return true
  }

  private isBlocked({ bin, near, slope }: { bin: number; near: number; slope: number }) {
    const start = bin * mostSteps
    for (let i = start + this.counts[bin] - 1; i >= start; i--) {
      if (this.slopes[i] < slope) return false
      if (this.distances[i] <= near) return true
    }
    return false
  }

  /** Only directions that the sheet closes from one side to the other count */
  private addOccluder({ ax, az, bx, bz, top }: Occluder) {
    const [x0, z0, x1, z1] = [ax - this.x, az - this.z, bx - this.x, bz - this.z]
    const cross = x0 * z1 - z0 * x1
    // seen edge on
    if (Math.abs(cross) < 1e-3) return
    const [fromX, fromZ, toX, toZ] = cross > 0 ? [x0, z0, x1, z1] : [x1, z1, x0, z0]
    const from = Math.atan2(fromZ, fromX)
    const width = Math.atan2(Math.abs(cross), x0 * x1 + z0 * z1)
    const first = Math.ceil(from / binAngle)
    const end = Math.floor((from + width) / binAngle)
    if (end <= first) return
    const [lineX, lineZ] = [toX - fromX, toZ - fromZ]
    const area = fromX * lineZ - fromZ * lineX
    const rise = top - this.y
    let before = distanceAt({ angle: first * binAngle, area, lineX, lineZ })
    for (let i = first; i < end; i++) {
      const after = distanceAt({ angle: (i + 1) * binAngle, area, lineX, lineZ })
      const far = Math.max(before, after)
      this.addStep({ bin: ((i % binCount) + binCount) % binCount, distance: far, slope: rise > 0 ? rise / far : rise / (Math.min(before, after) * shrink) })
      before = after
    }
  }

  private addStep({ bin, distance, slope }: { bin: number; distance: number; slope: number }) {
    const { distances, slopes } = this
    const start = bin * mostSteps
    let count = this.counts[bin]
    let at = start
    while (at < start + count && distances[at] <= distance) at++
    // an earlier wall is at least as steep
    if (at > start && slopes[at - 1] >= slope) return
    let past = at
    while (past < start + count && slopes[past] <= slope) past++
    const removed = past - at
    if (removed === 0 && count === mostSteps) {
      // no room: the new step takes the place of the one behind or before it, never closer than it stands
      if (at === start + count) at--
      distances[at] = Math.max(distances[at], distance)
      slopes[at] = Math.min(slopes[at], slope)
      return
    }
    distances.copyWithin(at + 1, past, start + count)
    slopes.copyWithin(at + 1, past, start + count)
    distances[at] = distance
    slopes[at] = slope
    this.counts[bin] = count + 1 - removed
  }
}

function distanceAt({ angle, area, lineX, lineZ }: { angle: number; area: number; lineX: number; lineZ: number }) {
  return area / (Math.cos(angle) * lineZ - Math.sin(angle) * lineX)
}
