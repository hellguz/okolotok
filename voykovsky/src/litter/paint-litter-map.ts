import type { Point2 } from '../world/area'
import type { LitterSources } from './find-litter-sources'
import { catchReach, litterMapLayout } from './litter-map-layout'

/** Metres that leaves fly beyond the crown, and how much further to the lee side in the usual west wind */
const flight = { beyond: 12, lee: 1.5 }

/** Leaves that gather on the road along a kerb, against those right under a maple: least, more where the usual west wind blows them against it, and metres from the kerb */
const gutter = { least: 0.14, lee: 0.4, reach: 1 }
/** The same around drains and speed bumps, and between and under parked cars, with the metres around those */
const [dipAmount, carAmount, carReach] = [0.45, 0.3, 0.5]
/** Metres added to the distance from drains and bumps, so that leaves in the air do not stop above them as at a wall */
const dipSpare = 0.2

/** Values over the whole area, row by row */
interface Map { side: number; cell: Point2; west: number; north: number }

/** Writes where leaves lie into the last layers of the cover tile: amount in red, distance to what stops them in green, shares of maple and of small leaves in blue and alpha */
export function paintLitterMap({ data, size, sources }: { data: Uint8Array; size: number; sources: LitterSources }) {
  const { across, rim, firstLayer } = litterMapLayout
  const inner = size - rim * 2
  const side = inner * across
  const map: Map = { side, cell: [(sources.halfX * 2) / side, (sources.halfZ * 2) / side], west: -sources.halfX, north: -sources.halfZ }
  const fallen = dropLeaves({ map, sources })
  const gathered = gatherLeaves({ map, sources })
  const distances = measureCatches({ map, sources })
  for (let layer = 0; layer < across * across; layer++) {
    const [left, top] = [(layer % across) * inner - rim, Math.floor(layer / across) * inner - rim]
    for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
      const from = clamp(top + row, side) * side + clamp(left + column, side)
      const to = ((firstLayer + layer) * size * size + row * size + column) * 4
      const all = fallen.heart[from] + fallen.maple[from] + fallen.small[from]
      data[to] = (1 - Math.exp(-(all + gathered[from]) * 1.6)) * 255
      data[to + 1] = Math.min(Math.max(distances[from] / catchReach / 2 + 0.5, 0), 1) * 255
      data[to + 2] = all > 0 ? (fallen.maple[from] / all) * 255 : 0
      data[to + 3] = all > 0 ? (fallen.small[from] / all) * 255 : 0
    }
  }
}

function dropLeaves({ map, sources }: { map: Map; sources: LitterSources }) {
  const fallen = { heart: new Float32Array(map.side ** 2), maple: new Float32Array(map.side ** 2), small: new Float32Array(map.side ** 2) }
  for (const { x, z, radius, amount, kind } of sources.crowns) {
    const reach = radius + flight.beyond
    const middle = x + flight.lee
    forCells({ map, low: [middle - reach, z - reach], high: [middle + reach, z + reach], visit: (i, east, south) => {
      const away = Math.sqrt((east - middle) ** 2 + (south - z) ** 2)
      if (away >= reach) return
      const thinned = away < radius ? 1 : ((reach - away) / flight.beyond) ** 3.2
      fallen[kind][i] += amount * thinned
    } })
  }
  return fallen
}

/** Leaves that wind, water and tyres carry to places that stop them, wherever they fell */
function gatherLeaves({ map, sources }: { map: Map; sources: LitterSources }) {
  const gathered = new Float32Array(map.side ** 2)
  for (const points of sources.kerbs) for (let i = 1; i < points.length; i++) nearKerb({ map, gathered, from: points[i - 1], to: points[i] })
  for (const { x, z, radius } of sources.dips) forCells({ map, low: [x - radius, z - radius], high: [x + radius, z + radius], visit: (i, east, south) => {
    gathered[i] = Math.max(gathered[i], dipAmount * Math.max(1 - Math.hypot(east - x, south - z) / radius, 0))
  } })
  for (const points of sources.cars) {
    const [xs, zs] = [0, 1].map((axis) => points.map((point) => point[axis]))
    const grown = points.map(([x, z]): Point2 => [grow({ value: x, all: xs }), grow({ value: z, all: zs })])
    forCells({ map, low: [Math.min(...xs) - carReach, Math.min(...zs) - carReach], high: [Math.max(...xs) + carReach, Math.max(...zs) + carReach], visit: (i, east, south) => {
      if (isInside({ rings: [grown], at: [east, south] })) gathered[i] = Math.max(gathered[i], carAmount)
    } })
  }
  return gathered
}

/** Moves a corner of a car away from its middle */
function grow({ value, all }: { value: number; all: number[] }) {
  const middle = all.reduce((sum, one) => sum + one, 0) / all.length
  return value + Math.sign(value - middle) * carReach
}

/** The road lies to the right of a kerb */
function nearKerb({ map, gathered, from, to }: { map: Map; gathered: Float32Array; from: Point2; to: Point2 }) {
  const [x, z] = [to[0] - from[0], to[1] - from[1]]
  const length = Math.hypot(x, z)
  if (length < 0.01) return
  const towardsRoad: Point2 = [-z / length, x / length]
  const amount = gutter.least + gutter.lee * Math.max(-towardsRoad[0], 0)
  const low: Point2 = [Math.min(from[0], to[0]) - gutter.reach, Math.min(from[1], to[1]) - gutter.reach]
  const high: Point2 = [Math.max(from[0], to[0]) + gutter.reach, Math.max(from[1], to[1]) + gutter.reach]
  forCells({ map, low, high, visit: (i, east, south) => {
    const along = ((east - from[0]) * x + (south - from[1]) * z) / length
    const away = (east - from[0]) * towardsRoad[0] + (south - from[1]) * towardsRoad[1]
    if (along < -0.2 || along > length + 0.2 || away < -0.3 || away > gutter.reach) return
    gathered[i] = Math.max(gathered[i], amount * Math.min((gutter.reach - away) / gutter.reach, 1))
  } })
}

/** Metres to the nearest wall, fence, hedge, trunk, parked car, drain or speed bump, negative inside houses */
function measureCatches({ map, sources }: { map: Map; sources: LitterSources }) {
  const distances = new Float32Array(map.side ** 2).fill(catchReach)
  const walls = sources.houses.flat().map((points) => [...points, points[0]])
  for (const points of [...walls, ...sources.lines, ...sources.cars.map((points) => [...points, points[0]])]) for (let i = 1; i < points.length; i++) nearLine({ map, distances, from: points[i - 1], to: points[i] })
  for (const { x, z, radius } of [...sources.trunks, ...sources.dips.map(({ x, z }) => ({ x, z, radius: -dipSpare }))]) nearTrunk({ map, distances, x, z, radius })
  for (const rings of sources.houses) markInside({ map, distances, rings })
  return distances
}

function nearLine({ map, distances, from, to }: { map: Map; distances: Float32Array; from: Point2; to: Point2 }) {
  const [x, z] = [to[0] - from[0], to[1] - from[1]]
  const length = x * x + z * z || 1
  const low: Point2 = [Math.min(from[0], to[0]) - catchReach, Math.min(from[1], to[1]) - catchReach]
  const high: Point2 = [Math.max(from[0], to[0]) + catchReach, Math.max(from[1], to[1]) + catchReach]
  forCells({ map, low, high, visit: (i, east, south) => {
    const t = Math.min(Math.max(((east - from[0]) * x + (south - from[1]) * z) / length, 0), 1)
    distances[i] = Math.min(distances[i], Math.sqrt((east - from[0] - x * t) ** 2 + (south - from[1] - z * t) ** 2))
  } })
}

/** Leaves gather less around a round trunk than along a wall, so it counts as a little further away */
function nearTrunk({ map, distances, x, z, radius }: { map: Map; distances: Float32Array; x: number; z: number; radius: number }) {
  forCells({ map, low: [x - catchReach, z - catchReach], high: [x + catchReach, z + catchReach], visit: (i, east, south) => {
    distances[i] = Math.min(distances[i], Math.max(Math.sqrt((east - x) ** 2 + (south - z) ** 2) - radius, 0) + 0.15)
  } })
}

function markInside({ map, distances, rings }: { map: Map; distances: Float32Array; rings: Point2[][] }) {
  const [xs, zs] = [0, 1].map((axis) => rings.flat().map((point) => point[axis]))
  forCells({ map, low: [Math.min(...xs), Math.min(...zs)], high: [Math.max(...xs), Math.max(...zs)], visit: (i, east, south) => {
    if (isInside({ rings, at: [east, south] })) distances[i] = -Math.abs(distances[i])
  } })
}

function isInside({ rings, at: [x, z] }: { rings: Point2[][]; at: Point2 }) {
  let crossings = 0
  for (const points of rings) for (let i = 0; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i], points[(i + 1) % points.length]]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) crossings++
  }
  return crossings % 2 === 1
}

/** Visits millions of cells, so what it hands over is not packed into objects */
function forCells({ map: { side, cell, west, north }, low, high, visit }: { map: Map; low: Point2; high: Point2; visit: (i: number, east: number, south: number) => void }) {
  const [left, right] = [clamp(Math.floor((low[0] - west) / cell[0]), side), clamp(Math.ceil((high[0] - west) / cell[0]), side)]
  const [top, bottom] = [clamp(Math.floor((low[1] - north) / cell[1]), side), clamp(Math.ceil((high[1] - north) / cell[1]), side)]
  for (let row = top; row <= bottom; row++) for (let column = left; column <= right; column++) {
    visit(row * side + column, west + (column + 0.5) * cell[0], north + (row + 0.5) * cell[1])
  }
}

function clamp(value: number, side: number) {
  return Math.min(Math.max(value, 0), side - 1)
}
