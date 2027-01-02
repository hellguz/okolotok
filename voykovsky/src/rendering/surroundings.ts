import type { Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { Area, Point2 } from '../world/area'
import { floorHeight } from '../world/floor-height'
import { groundHeight } from '../world/ground-height'
import { rasteriseRoofs } from './rasterise-roofs'

const cell = 4
/** Cells over which the lamplight fades out towards the edge of the area, or it would run on over all the land beyond */
const edgeCells = 5
/** Light that leaves let through and scatter down in a dense wood */
const leastUnderTrees = 0.45
const crownBase = 3
const crownTop = 17
const rays = Array.from({ length: 16 }, (_, i) => pointAt(i / 16))
/** Wall directions whose view of the sky is stored for every cell */
export const wallDirections = Array.from({ length: 8 }, (_, i) => pointAt(i / 8))
/** For every wall direction, how much each ray counts for it: together 1 */
const wallShares = wallDirections.map((direction) => shareRays(direction))
const horizonSteps = 24

interface Grid { area: Area; columns: number; rows: number }

/** The height of the ground shares its number with the share of road: whole steps of it, counted from below the lowest ground, and what is left over. The road stays below 1, or it would count as height */
export const heightSteps = { perMetre: 16, from: -64, mostRoad: 0.96 }

/** What stands around every cell of a grid over the area: roofs, crowns and how much sky they leave free */
export class Surroundings {
  readonly cell = cell
  readonly columns: number
  readonly rows: number
  /** Per cell [openness, leaf light, ground height with the share of road, see heightSteps, sunny ground], then the openness of walls in 8 directions, then [bridge height, bridge cover, red and blue lamplight from ground and walls] */
  readonly data: Float32Array
  private grid: Grid
  private roofs: Float32Array
  /** Height of the ground, and share of it that is road with traffic; the middle of a house counts as road too, because little snow lies below it */
  private grounds: Float32Array
  private roads: Float32Array
  private crowns: Float32Array
  /** Height of a bridge above the ground of each cell, 0 without one */
  private bridges: Float32Array

  /** Covers are the shares of light that crowns take away against full leaves, by species; findRoads gives the share of road of every cell */
  constructor({ area, covers, findRoads }: { area: Area; covers: Map<string, number>; findRoads: (grid: { columns: number; rows: number }) => Float32Array }) {
    const [columns, rows] = [Math.round((area.halfX * 2) / cell), Math.round((area.halfZ * 2) / cell)]
    this.columns = columns
    this.rows = rows
    this.grid = { area, columns, rows }
    this.roofs = rasteriseRoofs({ area, cell, columns, rows })
    this.crowns = rasteriseCrowns({ grid: this.grid, covers })
    this.bridges = rasteriseBridges(this.grid)
    this.data = new Float32Array(columns * rows * 16)
    this.grounds = new Float32Array(columns * rows)
    this.roads = findRoads({ columns, rows })
    this.measureOpenness()
  }

  /** Thins the crowns without leaves; findSun must follow */
  setCovers(covers: Map<string, number>) {
    this.crowns = rasteriseCrowns({ grid: this.grid, covers })
    for (const [i, crown] of this.crowns.entries()) this.data[i * 16 + 1] = leafLight(crown)
  }

  /** Finds the sunny ground under a sun, 0 to 1 for every cell, in steps of a few milliseconds */
  *findSun(sun: Vector3): Generator<void, Float32Array> {
    const { grid, roofs, crowns, bridges, columns, rows } = this
    const sunny = new Float32Array(columns * rows)
    if (sun.y <= 0) return sunny
    const values = new Float32Array(columns * rows)
    let begun = performance.now()
    for (let row = 0; row < rows * 2; row++) {
      // the first round looks for the sun, the second blurs what it has found
      if (row < rows) for (let column = 0; column < columns; column++) values[row * columns + column] = sunReaching({ grid, roofs, crowns, bridges, sun, column, row, start: 0 })
      else for (let column = 0; column < columns; column++) sunny[(row - rows) * columns + column] = meanAround({ grid, roofs, values, column, row: row - rows })
      if (performance.now() - begun < config.change.pieceTime) continue
      yield
      begun = performance.now()
    }
    return sunny
  }

  /** Lights the ground between two states that findSun() has found */
  showSun({ from, to, share }: { from: Float32Array; to: Float32Array; share: number }) {
    const { data } = this
    for (let i = 0; i < from.length; i++) data[i * 16 + 3] = from[i] + (to[i] - from[i]) * share
  }

  /** Spreads the lamplight on the ground over some twenty metres of open space, as walls and paving pass it on */
  addLampGlow({ red, blue }: { red: Float32Array; blue: Float32Array }) {
    const { grid, roofs, columns, rows, data } = this
    const { strength, half } = config.lampBounce
    const [reds, blues] = [red, blue].map((light) => blurGround({ grid, roofs, values: blurGround({ grid, roofs, values: light }) }))
    for (let i = 0; i < columns * rows; i++) {
      const [column, row] = [i % columns, Math.floor(i / columns)]
      const inside = Math.min(Math.min(column, row, columns - 1 - column, rows - 1 - row) / edgeCells, 1)
      const share = (strength * inside) / (1 + Math.max(reds[i], blues[i]) / half)
      data[i * 16 + 14] = reds[i] * share
      data[i * 16 + 15] = blues[i] * share
    }
  }

  /** What is known about the cell of a spot, without blending between cells */
  at({ x, z }: { x: number; z: number }) {
    const { roofs, grounds, data, columns, rows, grid: { area } } = this
    const column = Math.min(Math.max(Math.floor((x + area.halfX) / cell), 0), columns - 1)
    const row = Math.min(Math.max(Math.floor((z + area.halfZ) / cell), 0), rows - 1)
    const index = row * columns + column
    const start = index * 16
    return { index, roof: roofs[index], open: data[start], leafy: data[start + 1], ground: grounds[index], sunny: data[start + 3], bridgeHeight: data[start + 12], bridgeCover: data[start + 13] }
  }

  /** Direction away from the house around a spot, zero in its middle */
  wallNormal({ x, z }: { x: number; z: number }) {
    let [outX, outZ] = [0, 0]
    for (const [dx, dz] of rays) {
      const { roof } = this.at({ x: x + dx * cell * 2, z: z + dz * cell * 2 })
      if (roof > 0) continue
      outX += dx
      outZ += dz
    }
    const length = Math.hypot(outX, outZ)
    return length < 0.5 ? { x: 0, z: 0 } : { x: outX / length, z: outZ / length }
  }

  /** Share of the sun that arrives at a height above a cell */
  sunAbove({ index, height, sun }: { index: number; height: number; sun: Vector3 }) {
    if (sun.y <= 0) return 0
    const { grid, roofs, crowns, bridges, columns } = this
    return sunReaching({ grid, roofs, crowns, bridges, sun, column: index % columns, row: Math.floor(index / columns), start: height })
  }

  /** Bridges darken what lies below them, fading over a few metres beyond their edge */
  private measureBridges() {
    const { grid, bridges, columns, data } = this
    const cover = blurGround({ grid, values: bridges.map((height) => Number(height > 0)) })
    const heights = blurGround({ grid, values: bridges })
    for (const [i, share] of cover.entries()) {
      const ground = groundHeight({ area: grid.area, ...middle({ grid, i, columns }) })
      data[i * 16 + 12] = share > 0 ? ground + heights[i] / share : 0
      data[i * 16 + 13] = share
    }
  }

  private measureOpenness() {
    const { grid, roofs, crowns, grounds, roads, columns, rows, data } = this
    const { area } = grid
    const { perMetre, from, mostRoad } = heightSteps
    this.measureBridges()
    const horizons = new Float32Array(rays.length)
    const openings = new Float64Array(rays.length)
    for (let i = 0; i < columns * rows; i++) {
      const [column, row] = [i % columns, Math.floor(i / columns)]
      measureHorizons({ grid, roofs, column, row, horizons })
      // cells under a roof take part in blending with their neighbours, so they count as a wall foot
      data[i * 16] = roofs[i] > 0 ? 0.5 : flatOpenness(horizons)
      data[i * 16 + 1] = leafLight(crowns[i])
      grounds[i] = groundHeight({ area, x: (column + 0.5) * cell - area.halfX, z: (row + 0.5) * cell - area.halfZ })
      data[i * 16 + 2] = Math.round((grounds[i] - from) * perMetre) + (isInside({ grid, roofs, column, row }) ? 1 : roads[i]) * mostRoad
      for (let k = 0; k < openings.length; k++) openings[k] = 1 - (2 * horizons[k] + Math.sin(2 * horizons[k])) / Math.PI
      for (let k = 0; k < wallShares.length; k++) data[i * 16 + 4 + k] = wallOpenness(openings, wallShares[k])
    }
  }
}

/** Deep below a roof, as in passages through houses, where no snow lies; balconies and eaves are nearer to its edge */
function isInside({ grid: { columns, rows }, roofs, column, row }: { grid: Grid; roofs: Float32Array; column: number; row: number }) {
  if (column === 0 || row === 0 || column === columns - 1 || row === rows - 1) return false
  const i = row * columns + column
  return [i, i - 1, i + 1, i - columns, i + columns].every((cellIndex) => roofs[cellIndex] > 0)
}

function leafLight(crown: number) {
  return leastUnderTrees + (1 - leastUnderTrees) * Math.exp(-crown)
}

function pointAt(turn: number): Point2 {
  return [Math.cos(turn * Math.PI * 2), Math.sin(turn * Math.PI * 2)]
}

/** Angle above which the sky is free, per ray */
function measureHorizons({ grid, roofs, column, row, horizons }: { grid: Grid; roofs: Float32Array; column: number; row: number; horizons: Float32Array }) {
  const { columns, rows } = grid
  for (let i = 0; i < rays.length; i++) {
    const dx = rays[i][0]
    const dz = rays[i][1]
    let steepest = 0
    for (let step = 1; step <= horizonSteps; step++) {
      const c = Math.round(column + dx * step)
      const r = Math.round(row + dz * step)
      if (c < 0 || r < 0 || c >= columns || r >= rows) break
      const slope = roofs[r * columns + c] / (step * cell)
      if (slope > steepest) steepest = slope
    }
    horizons[i] = steepest === 0 ? 0 : Math.atan(steepest)
  }
}

/** Share of sky light that reaches level ground past the surrounding roofs */
function flatOpenness(horizons: Float32Array) {
  return horizons.reduce((sum, horizon) => sum + Math.cos(horizon) ** 2, 0) / horizons.length
}

/** The same for an upright wall, which only looks forward */
function wallOpenness(openings: Float64Array, shares: number[]) {
  let sum = 0
  for (let i = 0; i < shares.length; i++) sum += shares[i] * openings[i]
  return sum
}

function shareRays([x, z]: Point2) {
  const weights = rays.map(([dx, dz]) => Math.max(x * dx + z * dz, 0))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return weights.map((weight) => weight / total)
}

/** Share of the sun that reaches a height above a cell past roofs and crowns; crown density counts per crossed crown height */
function sunReaching({ grid, roofs, crowns, bridges, sun, column, row, start }: { grid: Grid; roofs: Float32Array; crowns: Float32Array; bridges: Float32Array; sun: Vector3; column: number; row: number; start: number }) {
  const flat = Math.hypot(sun.x, sun.z)
  const slope = sun.y / flat
  const inCrowns = (crownTop - crownBase) / slope / cell
  let leaves = 0
  for (let step = 0; start + step * cell * slope < 60; step++) {
    const [c, r] = [Math.round(column + (sun.x / flat) * step), Math.round(row + (sun.z / flat) * step)]
    if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows) break
    const height = start + step * cell * slope
    if (roofs[r * grid.columns + c] > height) return 0
    const bridge = bridges[r * grid.columns + c]
    if (bridge > 0 && Math.abs(bridge - height) < (slope * cell) / 2 + 1) return 0
    if (height >= crownBase && height <= crownTop) leaves += (crowns[r * grid.columns + c] * 1.5) / inCrowns
  }
  return Math.exp(-leaves)
}

/** Mean of the open cells within about ten metres */
function blurGround({ grid, roofs, values }: { grid: Grid; roofs?: Float32Array; values: Float32Array }) {
  return values.map((_, i) => meanAround({ grid, roofs, values, column: i % grid.columns, row: Math.floor(i / grid.columns) }))
}

function meanAround({ grid: { columns, rows }, roofs, values, column, row }: { grid: Grid; roofs?: Float32Array; values: Float32Array; column: number; row: number }) {
  let sum = 0
  let total = 0
  for (let r = Math.max(row - 2, 0); r <= Math.min(row + 2, rows - 1); r++) {
    for (let c = Math.max(column - 2, 0); c <= Math.min(column + 2, columns - 1); c++) {
      if (roofs && roofs[r * columns + c] > 0) continue
      sum += values[r * columns + c]
      total++
    }
  }
  return total === 0 ? 0 : sum / total
}

/** Leaf cover above each cell, softened by a few metres */
function rasteriseCrowns({ grid: { area, columns, rows }, covers }: { grid: Grid; covers: Map<string, number> }) {
  const crowns = new Float32Array(columns * rows)
  for (const [name, x, z, , radius] of area.trees) {
    if (name === 'shrub') continue
    const reach = radius + 4
    const [c0, c1] = range([(x - reach + area.halfX) / cell, (x + reach + area.halfX) / cell], columns)
    const [r0, r1] = range([(z - reach + area.halfZ) / cell, (z + reach + area.halfZ) / cell], rows)
    const strength = (radius / reach) ** 2 * 2 * (covers.get(name) ?? 1)
    for (let row = r0; row <= r1; row++) {
      for (let column = c0; column <= c1; column++) {
        const distance = Math.hypot((column + 0.5) * cell - area.halfX - x, (row + 0.5) * cell - area.halfZ - z)
        crowns[row * columns + column] += strength * Math.max(1 - (distance / reach) ** 2, 0)
      }
    }
  }
  return crowns
}

/** Decks close to the ground are ramps, which shade nothing */
function rasteriseBridges(grid: Grid) {
  const { area, columns, rows } = grid
  return Float32Array.from({ length: columns * rows }, (_, i) => {
    const spot = middle({ grid, i, columns })
    const height = floorHeight({ area, ...spot }) - groundHeight({ area, ...spot })
    return height > 2.5 ? height : 0
  })
}

function middle({ grid: { area }, i, columns }: { grid: Grid; i: number; columns: number }) {
  return { x: ((i % columns) + 0.5) * cell - area.halfX, z: (Math.floor(i / columns) + 0.5) * cell - area.halfZ }
}

function range(values: number[], size: number) {
  return [Math.max(Math.floor(Math.min(...values)), 0), Math.min(Math.ceil(Math.max(...values)), size - 1)]
}
