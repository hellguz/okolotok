import type { Area } from '../world/area'
import type { WalkFloor } from './walk-floor'

/** Metres to the middle of a track on a bridge within which somebody below might be taken for being in its way */
const reach = 4
/** Metres of room below a bridge from which people and trams there have nothing to do with those on it */
const headroom = 2.2

/** Tells people on the ground from trams on the bridge above them, since vehicles come without a height */
export class TramBridges {
  private floor: WalkFloor
  /** Both ends of every piece of track on bridges */
  private pieces: Float32Array

  constructor({ area, floor }: { area: Area; floor: WalkFloor }) {
    this.floor = floor
    this.pieces = Float32Array.from(area.tracks.filter(({ onDeck }) => onDeck).flatMap(({ points }) => points.slice(1).flatMap((end, i) => [...points[i], ...end])))
  }

  /** Whether tracks on a bridge pass over this place on the ground */
  isBelow(x: number, z: number) {
    const p = this.pieces
    for (let i = 0; i < p.length; i += 4) {
      const alongX = p[i + 2] - p[i]
      const alongZ = p[i + 3] - p[i + 1]
      const share = Math.min(Math.max(((x - p[i]) * alongX + (z - p[i + 1]) * alongZ) / (alongX * alongX + alongZ * alongZ), 0), 1)
      if (Math.hypot(p[i] + alongX * share - x, p[i + 1] + alongZ * share - z) < reach) return this.floor.height(1, x, z) - this.floor.height(0, x, z) > headroom
    }
    return false
  }
}
