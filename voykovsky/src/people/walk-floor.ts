import type { Area, Rise } from '../world/area'

/** One piece of a bridge: its corners and the heights of its two ends, ten numbers */
const numbersPerPiece = 10

/** Height under the feet of people, the same as floorHeight() gives, but without making garbage, as it runs for everyone in every picture */
export class WalkFloor {
  private area: Area
  private rises: Rise[]
  private pieces: Float32Array

  constructor(area: Area) {
    this.area = area
    this.rises = [area.street.rise, ...(area.terrain.fine ?? [])]
    this.pieces = Float32Array.from(area.street.decks.flatMap(({ sections }) => sections.slice(1).flatMap((end, i) => [...sections[i].slice(0, 5), ...end.slice(0, 5)])))
  }

  /** Level 0 is the ground, level 1 the highest bridge above this place, or the ground where there is none */
  height(level: number, x: number, z: number) {
    const ground = this.ground(x, z)
    if (level === 0) return ground
    let floor = ground
    for (let i = 0; i < this.pieces.length; i += numbersPerPiece) floor = Math.max(floor, this.deck(i, x, z))
    return floor
  }

  private ground(x: number, z: number) {
    const { step, columns, rows, heights } = this.area.terrain
    const column = Math.min(Math.max((x + this.area.halfX) / step, 0), columns - 1.001)
    const row = Math.min(Math.max((z + this.area.halfZ) / step, 0), rows - 1.001)
    let height = mixHeights(heights, columns, column, row)
    for (let i = 0; i < this.rises.length; i++) {
      const rise = this.rises[i]
      const across = (x - rise.x) / rise.step
      const down = (z - rise.z) / rise.step
      if (across >= 0 && down >= 0 && across < rise.columns - 1 && down < rise.rows - 1) height += mixHeights(rise.heights, rise.columns, across, down)
    }
    return height
  }

  /** Height of the piece at i, or -Infinity beside it; a, b are the corners of its start and d, c those of its end */
  private deck(i: number, x: number, z: number) {
    const p = this.pieces
    const low = p[i + 4]
    const high = p[i + 9]
    const isBeside = x < Math.min(p[i], p[i + 2], p[i + 5], p[i + 7]) || x > Math.max(p[i], p[i + 2], p[i + 5], p[i + 7]) || z < Math.min(p[i + 1], p[i + 3], p[i + 6], p[i + 8]) || z > Math.max(p[i + 1], p[i + 3], p[i + 6], p[i + 8])
    if (isBeside) return -Infinity
    const first = triangleHeight(x, z, p[i], p[i + 1], low, p[i + 2], p[i + 3], low, p[i + 7], p[i + 8], high)
    return first > -Infinity ? first : triangleHeight(x, z, p[i], p[i + 1], low, p[i + 7], p[i + 8], high, p[i + 5], p[i + 6], high)
  }
}

function mixHeights(heights: number[], columns: number, column: number, row: number) {
  const c = Math.floor(column)
  const r = Math.floor(row)
  const u = column - c
  const v = row - r
  const i = r * columns + c
  return (heights[i] * (1 - u) + heights[i + 1] * u) * (1 - v) + (heights[i + columns] * (1 - u) + heights[i + columns + 1] * u) * v
}

/** Plain numbers instead of an object, because this runs thousands of times per second */
function triangleHeight(x: number, z: number, ax: number, az: number, ay: number, bx: number, bz: number, by: number, cx: number, cz: number, cy: number) {
  const size = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
  if (size === 0) return -Infinity
  const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / size
  const w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / size
  return Math.min(1 - v - w, v, w) < -1e-6 ? -Infinity : ay * (1 - v - w) + by * v + cy * w
}
