import { Vector3 } from 'three/webgpu'
import { Curve } from './curve'
import { tatraShape } from './tatra-shape'
import type { Place } from './tram-parts'
import { TramShell } from './tram-shell'

const { noseStart, heights: { gutter, roof } } = tatraShape
const halfWidth = new Curve([[0.3, 1.215], [0.8, 1.245], [1.2, 1.25], [1.6, 1.245], [2.2, 1.225], [2.6, 1.2]])
const tip = new Curve([[0.3, 6.78], [0.8, 6.9], [1.2, 6.93], [1.6, 6.9], [2.1, 6.79], [2.5, 6.68], [2.6, 6.66]])
/** Below 1 the roof is boxier than an ellipse */
const roundness = 0.72
const small = 0.01

/** Outside of the T3; both ends have the same shape */
export class TatraShell extends TramShell {
  constructor(end: 1 | -1) {
    super(end, { noseStart, halfWidth, tip, corner: { ahead: 0.6, across: 0.99, front: 0.68 } })
  }

  /** Place on the roof: share goes from 0 at the gutter to 1 in the middle; over the nose the roof comes down to the front as well */
  roof({ side, along, share, offset = 0 }: { side: number; along: number; share: number; offset?: number }): Place {
    const position = this.roofPoint({ side, along, share })
    const normal = new Vector3(0, 1, 0)
    if (share < 0.995) {
      const right = this.roofPoint({ side, along: along + small, share }).sub(this.roofPoint({ side, along: along - small, share }))
      const up = this.roofPoint({ side, along, share: share + small / 2 }).sub(position)
      normal.crossVectors(right, up).normalize()
      if (normal.y < 0) normal.negate()
    }
    return { position: position.addScaledVector(normal, offset), normal }
  }

  private roofPoint({ side, along, share }: { side: number; along: number; share: number }) {
    const { position } = this.place({ side, along: Math.min(along, noseStart + 1), y: gutter })
    const angle = (Math.min(share, 1) * Math.PI) / 2
    const across = Math.max(Math.cos(angle), 0) ** roundness
    const past = Math.max(Math.abs(position.x) - noseStart, 0)
    return new Vector3(Math.sign(position.x) * (Math.abs(position.x) - past * (1 - across)), gutter + (roof - gutter) * Math.sin(angle) ** roundness, position.z * across)
  }
}
