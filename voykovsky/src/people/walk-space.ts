import { areaSize } from '../place/area-size'
import type { WalkField } from './walk-field'
import type { WalkNetwork } from './walk-network'

/** Metres per cell, and the area that the cells reach over */
const cell = 0.5
const { halfX, halfZ } = areaSize
const [columns, rows] = [(halfX * 2) / cell, (halfZ * 2) / cell]
/** Metres to each side of the middle of a crossing on which people may walk */
const halfStrip = 2.1

interface Strip { hasSignals: boolean; a: readonly number[]; b: readonly number[] }

/** Where a person may set foot: off obstacles, and on a crossing only with leave */
export class WalkSpace {
  private field: WalkField
  /** Number of the crossing over each cell plus one, 0 off all crossings */
  private marks = new Uint8Array(columns * rows)
  /** 1 for pairs of crossings that have the same light */
  private readonly twins: Uint8Array
  private readonly count: number

  constructor({ network, field }: { network: WalkNetwork; field: WalkField }) {
    this.field = field
    if (network.crossings.length > 254) throw new Error('Too many crossings for one byte')
    this.count = network.crossings.length
    this.twins = Uint8Array.from(network.crossings.flatMap((one) => network.crossings.map((other) => (isTwin(one, other) || isTwin(other, one) ? 1 : 0))))
    network.crossings.forEach(({ a, b }, crossing) => this.mark(crossing, a[0], a[1], b[0], b[1]))
  }

  room(level: number, x: number, z: number) {
    return this.field.room(level, x, z)
  }

  isWet(x: number, z: number) {
    return this.field.isWet(x, z)
  }

  /** Number of the crossing at a place on the ground, or -1 */
  crossingAt(x: number, z: number) {
    const column = Math.floor((x + halfX) / cell)
    const row = Math.floor((z + halfZ) / cell)
    if (column < 0 || row < 0 || column >= columns || row >= rows) return -1
    return this.marks[row * columns + column] - 1
  }

  /** may and had are the crossings that this person is allowed on */
  isAllowed(level: number, x: number, z: number, may: number, had: number) {
    if (level === 1) return true
    const crossing = this.crossingAt(x, z)
    return crossing < 0 || crossing === may || crossing === had || this.isSame(crossing, may) || this.isSame(crossing, had)
  }

  private isSame(crossing: number, given: number) {
    return given >= 0 && this.twins[crossing * this.count + given] === 1
  }

  /** Whether a straight line keeps some room on both sides and off crossings that are not allowed; out of a narrow corner the room only has to grow */
  isStraight(level: number, ax: number, az: number, bx: number, bz: number, need: number, may: number, had: number) {
    const steps = Math.max(Math.ceil(Math.hypot(bx - ax, bz - az) / 0.35), 1)
    const first = this.field.room(level, ax, az) + 0.02
    for (let i = 1; i <= steps; i++) {
      const x = ax + ((bx - ax) * i) / steps
      const z = az + ((bz - az) * i) / steps
      if (this.field.room(level, x, z) < Math.min(need, first + (i - 1) * 0.08) || !this.isAllowed(level, x, z, may, had)) return false
    }
    return true
  }

  private mark(crossing: number, ax: number, az: number, bx: number, bz: number) {
    const length = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / length
    const dz = (bz - az) / length
    const reach = halfStrip + cell
    const top = Math.floor((Math.min(az, bz) - reach + halfZ) / cell)
    const left = Math.floor((Math.min(ax, bx) - reach + halfX) / cell)
    for (let row = Math.max(top, 0); row * cell - halfZ < Math.max(az, bz) + reach && row < rows; row++) {
      for (let column = Math.max(left, 0); column * cell - halfX < Math.max(ax, bx) + reach && column < columns; column++) {
        const x = (column + 0.5) * cell - halfX - ax
        const z = (row + 0.5) * cell - halfZ - az
        const along = x * dx + z * dz
        // cells that only touch the kerb stay free, so that somebody can wait at it
        if (along > 0.2 && along < length - 0.2 && Math.abs(x * dz - z * dx) < reach) this.marks[row * columns + column] = crossing + 1
      }
    }
  }
}

/** Whether the middle of a crossing with signals lies on another one of the same direction: both have the same light */
function isTwin(short: Strip, long: Strip) {
  if (short === long || !short.hasSignals || !long.hasSignals) return false
  const [east, south] = [long.b[0] - long.a[0], long.b[1] - long.a[1]]
  const length = Math.hypot(east, south)
  const [ownEast, ownSouth] = [short.b[0] - short.a[0], short.b[1] - short.a[1]]
  if (Math.abs(east * ownEast + south * ownSouth) < 0.9 * length * Math.hypot(ownEast, ownSouth)) return false
  const x = (short.a[0] + short.b[0]) / 2 - long.a[0]
  const z = (short.a[1] + short.b[1]) / 2 - long.a[1]
  const along = (x * east + z * south) / length
  return along > 0 && along < length && Math.abs(x * south - z * east) / length < halfStrip + cell
}
