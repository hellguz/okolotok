import { MathUtils } from 'three/webgpu'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import { isWarmCover } from '../world/street/is-warm-cover'
import { fieldGrid } from './field-grid'
import { findNearWalls } from './find-near-walls'
import type { Wall } from './list-walls'
import type { SnowField } from './snow-field'
import type { LyingSnow } from './snow-sheet'
import { splineGrid, spreadSpline } from './spread-spline'
import type { Steps } from './steps'

/** Metres between two places at which snow is measured; the ones around the field decide how far an edge draws back */
const step = fieldGrid.pace * splineGrid.every
const rim = 2
const count = splineGrid.count + rim * 2
/** Metres by which snow may stand above the places beside it; the bank or edge in front covers the rest */
const ledge = 0.06
/** Metres of snow below which the painted ground is enough, where the blanket has come out of it, and how far it hides below */
const thin = { from: 0.012, to: 0.05, below: 0.05 }
/** Metres from the middle of a warm cover in the ground to where its hollow in the snow begins and ends */
const hollow = { from: 0.75, to: 1.5 }
/** Metres from a wall within which the finer shape of the snow there counts, see plan-ground-drifts.ts, where the blanket is whole again, and the share of it that is left */
const beside = { from: 0.5, to: 1, left: 0.04 }
/** Rows whose ground is measured in one step */
const rowsPerStep = 8

interface Place { x: number; z: number }

/** The snow that fell on open ground, roads and paths, without heaps and traces */
export class SnowBlanket {
  private area: Area
  private walls: Wall[]
  private warm: Place[]
  /** Kept for the next cell, so only one may be worked on at a time */
  private depths = new Float32Array(count * count)
  private lower = new Float32Array(splineGrid.count ** 2)
  private heights = new Float32Array(splineGrid.count ** 2)

  constructor({ area, walls }: { area: Area; walls: Wall[] }) {
    this.area = area
    this.walls = walls
    this.warm = area.street.details.filter(([kind, x, z]) => isWarmCover({ kind, x, z })).map(([, x, z]) => ({ x, z }))
  }

  /** Writes the height of the ground and of the snow on it into a field */
  *lay({ field, snow }: { field: SnowField; snow: LyingSnow }): Steps<void> {
    const { left, top, ground, up } = field
    const { depths, lower, heights, area } = this
    const [x, z, half] = [left + fieldGrid.metres / 2, top + fieldGrid.metres / 2, fieldGrid.metres / 2 + step * 5]
    const walls = findNearWalls({ walls: this.walls, x, z, reach: half + beside.to })
    const covers = this.warm.filter((cover) => Math.max(Math.abs(cover.x - x), Math.abs(cover.z - z)) < half + hollow.to)
    const first = -(fieldGrid.rim / splineGrid.every + splineGrid.before + rim)
    for (let r = 0; r < count; r++) {
      for (let k = 0; k < count; k++) depths[r * count + k] = findDepth({ snow, covers, walls, x: left + (first + k) * step, z: top + (first + r) * step })
      yield
    }
    for (let r = 0; r < splineGrid.count; r++) {
      for (let k = 0; k < splineGrid.count; k++) {
        const at = r * splineGrid.count + k
        lower[at] = evenOut({ depths, at: (r + rim) * count + k + rim })
        heights[at] = groundHeight({ area, x: left + (first + rim + k) * step, z: top + (first + rim + r) * step })
      }
      if (r % rowsPerStep === 0) yield
    }
    yield* spreadSpline({ from: heights, to: ground })
    yield* spreadSpline({ from: lower, to: up })
    for (let i = 0; i < up.length; i++) up[i] -= thin.below * (1 - MathUtils.smoothstep(up[i], thin.from, thin.to))
    yield
  }
}

/** Snow at a place, less of it around warm covers and beside walls */
function findDepth({ snow, covers, walls, x, z }: { snow: LyingSnow; covers: Place[]; walls: Wall[]; x: number; z: number }) {
  let [cover, wall] = [hollow.to, beside.to]
  for (const other of covers) cover = Math.min(cover, Math.hypot(other.x - x, other.z - z))
  for (const other of walls) wall = Math.min(wall, findAway({ wall: other, x, z }))
  return snow.depthAt({ x, z }) * MathUtils.smoothstep(cover, hollow.from, hollow.to) * MathUtils.lerp(beside.left, 1, MathUtils.smoothstep(wall, beside.from, beside.to))
}

/** Metres to a wall from a place straight in front of it or behind it, elsewhere endless */
function findAway({ wall: { from: [a, b], to: [c, d] }, x, z }: { wall: Wall; x: number; z: number }) {
  const [u, w] = [c - a, d - b]
  const length = Math.hypot(u, w) || 1
  const along = ((x - a) * u + (z - b) * w) / length
  return along < 0 || along > length ? Infinity : Math.abs((x - a) * w - (z - b) * u) / length
}

/** Mean of nine places after each has drawn back from lower snow beside it, the same in every direction */
function evenOut({ depths, at }: { depths: Float32Array; at: number }) {
  let sum = 0
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) sum += drawBack({ depths, at: at + i * count + j }) * (2 - Math.abs(i)) * (2 - Math.abs(j))
  return sum / 16
}

function drawBack({ depths, at }: { depths: Float32Array; at: number }) {
  const own = depths[at]
  const straight = Math.min(depths[at - 1], depths[at + 1], depths[at - count], depths[at + count])
  const diagonal = Math.min(depths[at - count - 1], depths[at - count + 1], depths[at + count - 1], depths[at + count + 1])
  return Math.min(own, straight + ledge, own * 0.3 + diagonal * 0.7 + ledge)
}
