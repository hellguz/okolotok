import type { Steps } from '../weather/steps'
import { workOn } from '../weather/work-on'
import { floorHeight } from '../world/floor-height'
import type { TrafficNet } from './traffic-net'

type Area = Parameters<typeof floorHeight>[0]['area']

/** Metres that a road climbs per metre at most, and half the distance between left and right wheels */
const steepest = 0.09
const halfTrack = 0.76
/** Metres above the ground from which a car is on a bridge */
const onBridge = 2

/** Height and slope to the side of the road at both ends of every cell, worked out once; cars on a bridge stay on it, others go below */
export class TrafficFloor {
  /** Two values per cell */
  readonly height: Float32Array
  /** Metres that the right side lies lower than the left, per metre */
  readonly bank: Float32Array
  /** 1 for cells on a bridge, where nobody walks */
  readonly isRaised: Uint8Array

  /** isMeasured false leaves the floor flat for whoever goes through measureAll() between pictures */
  constructor({ net, area, isMeasured = true }: { net: TrafficNet; area: Area; isMeasured?: boolean }) {
    this.height = new Float32Array(net.count * 2)
    this.bank = new Float32Array(net.count * 2)
    this.isRaised = new Uint8Array(net.count)
    if (isMeasured) workOn({ steps: this.measureAll({ net, area }), patience: Infinity })
  }

  /** Measures the cells route by route */
  *measureAll({ net, area }: { net: TrafficNet; area: Area }): Steps<void> {
    const isKnown = new Uint8Array(net.count)
    for (const { cells } of net.routes) {
      let feet = Infinity
      for (const cell of cells) {
        if (isKnown[cell] === 0) this.measure({ net, area, cell, feet })
        isKnown[cell] = 1
        feet = this.height[cell * 2 + 1]
      }
      yield
    }
    for (const { cells } of net.routes) this.smooth({ net, cells })
  }

  private measure({ net: { ends }, area, cell, feet }: { net: TrafficNet; area: Area; cell: number; feet: number }) {
    let under = feet
    for (let end = 0; end < 2; end++) {
      const [x, z, heading] = [ends[cell * 6 + end * 3], ends[cell * 6 + end * 3 + 1], ends[cell * 6 + end * 3 + 2]]
      const height = floorHeight({ area, x, z, feet: under })
      const [side, down] = [-Math.sin(heading) * halfTrack, Math.cos(heading) * halfTrack]
      const right = floorHeight({ area, x: x + side, z: z + down, feet: height })
      const left = floorHeight({ area, x: x - side, z: z - down, feet: height })
      this.height[cell * 2 + end] = height
      this.bank[cell * 2 + end] = Math.min(Math.max((left - right) / (2 * halfTrack), -0.07), 0.07)
      if (height > floorHeight({ area, x, z, feet: -Infinity }) + onBridge) this.isRaised[cell] = 1
      under = height
    }
  }

  /** Where the drawn bank of the avenue ends abruptly outside the area, cars go down it slowly */
  private smooth({ net: { length }, cells }: { net: TrafficNet; cells: Int32Array }) {
    const { height } = this
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i] * 2
      if (i > 0) height[cell] = Math.max(height[cell], height[cells[i - 1] * 2 + 1])
      height[cell + 1] = Math.max(height[cell + 1], height[cell] - steepest * length[cells[i]])
    }
    for (let i = cells.length - 1; i >= 0; i--) {
      const cell = cells[i] * 2
      if (i < cells.length - 1) height[cell + 1] = Math.max(height[cell + 1], height[cells[i + 1] * 2])
      height[cell] = Math.max(height[cell], height[cell + 1] - steepest * length[cells[i]])
    }
  }
}
