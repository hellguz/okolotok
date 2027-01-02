import { MathUtils } from 'three/webgpu'
import { cutField } from './cut-field'
import { fieldGrid } from './field-grid'
import { findOpenness } from './find-openness'
import type { Wall } from './list-walls'
import type { SnowField } from './snow-field'
import { SnowHeights } from './snow-heights'
import type { Steps } from './steps'

const { rim, wide, pace } = fieldGrid
/** Differences between the surface and its triangles that begin to show: metres of height, lean, and shares of dirt and bare ground */
const seen = { metres: 0.015, lean: 0.3, soil: 0.25 }
/** Metres of height that show where snow ends, as they move its rim */
const atRim = 0.007
/** Metres of snow over which its lean takes over from that of the ground, so that its rim has no edge */
const settled = { from: 0.004, to: 0.05 }
/** Metres above the ground below which nothing shows */
const hidden = -0.012
/** Lean between which snow begins to stand out from the ground around it */
const slope = { low: 0.25, high: 0.8 }
/** Metres in front of a wall that are surely not below its eaves in the coarse shelter map */
const eaves = 1.2
/** Metres behind a wall to which corners of snow in front of it can reach; they keep their height, or the wall would show the edge as teeth */
const behind = 1
/** Rows whose lean is measured in one step */
const rowsPerStep = 32

/** Corners of the snow on the ground: the place whose sky counts, the way from there to the surface, its normal, `soil` and the place itself, see create-cap-geometry.ts; surface is the same snow for feet */
export interface GroundShape { surface: SnowHeights; count: number; positions: number[]; ways: number[]; normals: number[]; soil: number[]; places: number[]; indices: number[] }

/** Turns a field into as few triangles as it needs. Normals come from the field and not from the triangles */
export function* shapeGroundSnow({ field, walls }: { field: SnowField; walls: Wall[] }): Steps<GroundShape> {
  const { up } = field
  const leans = yield* measureLeans(field)
  const shape: GroundShape = { surface: new SnowHeights(field), count: 0, positions: [], ways: [], normals: [], soil: [], places: [], indices: [] }
  const numbers = new Int32Array(wide * wide).fill(-1)
  yield* cutField({
    misfit: (a, b, middle) => measureMisfit({ field, leans, a, b, middle }),
    found: (a, b, c) => {
      if (Math.max(up[a], up[b], up[c]) <= hidden) return
      for (const at of [a, b, c]) {
        if (numbers[at] < 0) numbers[at] = addCorner({ at, field, leans, walls, shape })
        shape.indices.push(numbers[at])
      }
    },
  })
  return shape
}

/** How much the middle of a side differs from what lies halfway between its ends, above 1 where that shows */
function measureMisfit({ field: { up, dirt, bare }, leans, a, b, middle }: { field: SnowField; leans: Float32Array; a: number; b: number; middle: number }) {
  if (up[a] < hidden && up[b] < hidden && up[middle] < hidden) return 0
  const isRim = Math.min(up[a], up[b], up[middle]) < 0 && Math.max(up[a], up[b], up[middle]) > 0
  const metres = Math.abs((up[a] + up[b]) / 2 - up[middle]) / (isRim ? atRim : seen.metres)
  const lean = (Math.abs((leans[a * 2] + leans[b * 2]) / 2 - leans[middle * 2]) + Math.abs((leans[a * 2 + 1] + leans[b * 2 + 1]) / 2 - leans[middle * 2 + 1])) / seen.lean
  const soil = (Math.abs((dirt[a] + dirt[b]) / 2 - dirt[middle]) + Math.abs((bare[a] + bare[b]) / 2 - bare[middle])) / seen.soil
  return Math.max(metres, lean, soil)
}

/** Rise of the surface per metre to the east and south at every place */
function* measureLeans({ ground, up }: SnowField): Steps<Float32Array> {
  const leans = new Float32Array(wide * wide * 2)
  for (let r = 1; r < wide - 1; r++) {
    if (r % rowsPerStep === 0) yield
    for (let k = 1; k < wide - 1; k++) {
      const at = r * wide + k
      const share = MathUtils.smoothstep(up[at], settled.from, settled.to)
      leans[at * 2] = (ground[at + 1] - ground[at - 1] + (up[at + 1] - up[at - 1]) * share) / (2 * pace)
      leans[at * 2 + 1] = (ground[at + wide] - ground[at - wide] + (up[at + wide] - up[at - wide]) * share) / (2 * pace)
    }
  }
  return leans
}

function addCorner({ at, field, leans, walls, shape }: { at: number; field: SnowField; leans: Float32Array; walls: Wall[]; shape: GroundShape }) {
  const { left, top, ground, up, dirt, blend, bare } = field
  const [x, z] = [left + ((at % wide) - rim) * pace, top + (Math.floor(at / wide) - rim) * pace]
  const [leanX, leanZ] = [leans[at * 2], leans[at * 2 + 1]]
  const size = Math.hypot(leanX, 1, leanZ)
  const sky = findSky({ walls, x, z })
  const steep = MathUtils.smoothstep(Math.hypot(leanX, leanZ), slope.low, slope.high)
  shape.positions.push(sky.x, ground[at], sky.z)
  shape.ways.push(x - sky.x, z - sky.z, up[at])
  shape.normals.push(-leanX / size, 1 / size, -leanZ / size)
  shape.soil.push(bare[at] > 0.02 ? -bare[at] : dirt[at], findOpenness({ field, at }), 1 + blend[at] * (1 - steep))
  shape.places.push(x, z)
  return shape.count++
}

/** The nearest place in front of walls that is not below their eaves; snow drifts in from there */
function findSky({ walls, x, z }: { walls: Wall[]; x: number; z: number }) {
  const place = { x, z }
  for (const { from: [a, b], to: [c, d] } of walls) {
    const length = Math.hypot(c - a, d - b) || 1
    const [u, w] = [(c - a) / length, (d - b) / length]
    const along = (place.x - a) * u + (place.z - b) * w
    const away = (place.x - a) * w - (place.z - b) * u
    if (along < 0 || along > length || away < -behind || away >= eaves) continue
    place.x += w * (eaves - away)
    place.z -= u * (eaves - away)
  }
  return place
}
