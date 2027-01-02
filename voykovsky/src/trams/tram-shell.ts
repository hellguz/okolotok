import { Vector3 } from 'three/webgpu'
import type { Curve } from './curve'
import type { Place } from './tram-parts'

/** Where the nose begins, half the width and the reach of the nose over the height, and how the nose is rounded in plan: first handle ahead and across, second handle across */
export interface TramOutline { noseStart: number; halfWidth: Curve; tip: Curve; corner: { ahead: number; across: number; front: number } }
interface Spot { side: number; along: number; y: number; offset?: number }

const small = 0.002

/** Outside of a tram. along runs from its middle along its side in metres; from noseStart to noseStart + 1 it goes round the nose to the middle of the front. end is 1 for the front half and -1 for the rear */
export class TramShell {
  constructor(private readonly end: 1 | -1, private readonly outline: TramOutline) {}

  get noseStart() {
    return this.outline.noseStart
  }

  place({ side, along, y, offset = 0 }: Spot): Place {
    const position = this.point({ side, along, y })
    const right = this.point({ side, along: along + small, y }).sub(this.point({ side, along: along - small, y }))
    const up = this.point({ side, along, y: y + small }).sub(this.point({ side, along, y: y - small }))
    const normal = right.cross(up).normalize()
    // outwards is across the side of the tram and turns ahead round the nose
    const turn = Math.min(Math.max(along - this.noseStart, 0), 1)
    if (normal.x * this.end * turn + normal.z * side * (1 - turn) < 0) normal.negate()
    return { position: position.addScaledVector(normal, offset), normal }
  }

  /** The way along the shell at which a line parallel to the axis meets the nose */
  findAcross({ z, y }: { z: number; y: number }) {
    let [low, high] = [this.noseStart, this.noseStart + 1]
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2
      if (this.point({ side: 1, along: middle, y }).z > z) low = middle
      else high = middle
    }
    return low
  }

  private point({ side, along, y }: Spot) {
    const { noseStart, halfWidth, tip, corner } = this.outline
    const wide = halfWidth.at(y)
    if (along <= noseStart) return new Vector3(this.end * along, y, side * wide)
    const t = along - noseStart
    const reach = tip.at(y) - noseStart
    const rest = 1 - t
    // leaves the side smoothly, gets round the corner and meets the other half squarely
    const forward = 3 * rest * rest * t * corner.ahead + 3 * rest * t * t + t * t * t
    const across = rest * rest * rest + 3 * rest * rest * t * corner.across + 3 * rest * t * t * corner.front
    return new Vector3(this.end * (noseStart + reach * forward), y, side * wide * across)
  }
}
