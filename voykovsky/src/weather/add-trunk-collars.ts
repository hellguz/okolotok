import { MathUtils, Vector3 } from 'three/webgpu'
import { config } from '../config'
import { fieldGrid } from './field-grid'
import { findOpenness } from './find-openness'
import { findRootSwell } from './find-root-swell'
import { findTrunkFoot } from './find-trunk-foot'
import { findUnevenness } from './find-unevenness'
import { readField } from './read-field'
import type { GroundShape } from './shape-ground-snow'
import type { SnowField } from './snow-field'
import { SnowSurface, type SurfacePoint } from './snow-surface'
import type { Trunk } from './trunk'

const { rim, wide, metres, pace } = fieldGrid
const { cos, max, min, round, sin } = Math
/** Rings of a collar: metres from the bark for a thick trunk, share of its climb, share of the shade right at the bark, metres above the snow around it, and how far its own shape lights it instead of that snow. The first hides inside the trunk; the last two look exactly like the snow in which they run out, so that no line shows */
const rings = [{ out: -0.05, climb: 1.4, shade: 1, lift: 0.012, own: 1 }, { out: 0.006, climb: 0.95, shade: 1, lift: 0.012, own: 1 }, { out: 0.05, climb: 0.65, shade: 0.55, lift: 0.01, own: 1 }, { out: 0.12, climb: 0.28, shade: 0.18, lift: 0.007, own: 0.5 }, { out: 0.21, climb: 0, shade: 0, lift: 0.004, own: 0 }, { out: 0.36, climb: 0, shade: 0, lift: -0.02, own: 0 }]
/** Metres around a trunk in which the snow is looked up */
const reach = 1.2
/** Radius of a trunk in metres that gets a whole collar, and what is left of it around the thinnest */
const thick = { radius: 0.24, least: 0.45 }
/** Corners around a trunk per metre of its radius, and the fewest and most of them */
const sides = { perMetre: 75, least: 10, most: 20 }
/** Metres of snow below which bark keeps no collar */
const thin = 0.02
const [ahead, aside, normal, snow] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]

/** Lets the snow of a cell climb the bark of the trunks in it, unevenly and higher to windward, darker the closer it comes: a ring of a few triangles in the same shape, so it costs no draw */
export function addTrunkCollars({ field, trunks, shape }: { field: SnowField; trunks: Trunk[]; shape: GroundShape }) {
  for (const trunk of trunks) if (isWithin({ field, trunk })) addCollar({ field, trunk, shape })
}

/** Each trunk belongs to one cell */
function isWithin({ field: { left, top }, trunk: { x, z } }: { field: SnowField; trunk: Trunk }) {
  return x >= left && x < left + metres && z >= top && z < top + metres
}

function addCollar({ field, trunk, shape }: { field: SnowField; trunk: Trunk; shape: GroundShape }) {
  const depth = readField({ field, values: field.up, x: trunk.x, z: trunk.z })
  if (depth < thin) return
  const { climb, shade, wind: [windX, windZ] } = config.trunkSnow
  const { x, z, radius } = findTrunkFoot({ trunk, height: depth })
  const size = MathUtils.lerp(thick.least, 1, MathUtils.smoothstep(radius, 0, thick.radius))
  const count = MathUtils.clamp(round(radius * sides.perMetre), sides.least, sides.most)
  const most = min(depth * climb.share, climb.most) * size
  const first = shape.count
  const surface = new SnowSurface({ shape, x, z, reach })
  const lit: number[][] = []
  for (const { out, climb: share, shade: dark, lift } of rings) for (let k = 0; k < count; k++) {
    const angle = (k / count) * Math.PI * 2
    const [toX, toZ] = [cos(angle), sin(angle)]
    const uneven = findUnevenness({ x: x * 3 + toX * 0.42, z: z * 3 + toZ * 0.42 }) - 0.9
    const away = max(radius * findRootSwell({ trunk, toX, toZ, height: depth }) + out * size * (out > 0 ? 1 + uneven : 1), radius * 0.4)
    const place = { x: x + toX * away, z: z + toZ * away }
    const windward = MathUtils.smoothstep(toX * windX + toZ * windZ, -0.8, 0.9)
    const height = most * MathUtils.clamp(MathUtils.lerp(climb.lee, 1, windward) + uneven * 0.9, 0.12, 1.4)
    const ground = readField({ field, values: field.ground, ...place })
    const around = surface.read(place) ?? guessSurface({ field, ...place })
    const [dirt, openness, foot] = around.soil
    shape.positions.push(place.x, ground, place.z)
    shape.ways.push(0, 0, around.height - ground + height * share + min(lift, depth * 0.3))
    shape.soil.push(dirt, openness - shade * dark, 1 + (foot - 1) * (1 - dark))
    lit.push(around.normal)
    shape.places.push(place.x, place.z)
    shape.count++
  }
  for (let r = 0; r < rings.length; r++) for (let k = 0; k < count; k++) {
    addNormal({ shape, first, count, r, k, around: lit[r * count + k] })
    if (r === rings.length - 1) continue
    const [a, b] = [first + r * count + k, first + r * count + ((k + 1) % count)]
    shape.indices.push(a, b, a + count, b, b + count, a + count)
  }
}

/** The snow at a place that none is drawn at in this cell, just beyond its edge */
function guessSurface({ field, x, z }: { field: SnowField; x: number; z: number }): SurfacePoint {
  const [ground, up, dirt, blend] = [field.ground, field.up, field.dirt, field.blend].map((values) => readField({ field, values, x, z }))
  return { height: ground + up, normal: [0, 1, 0], soil: [dirt, findOpenness({ field, at: findSquare({ field, x, z }) }), 1 + blend] }
}

/** The way straight up from the surface between the corners beside this one, on outer rings that of the snow around */
function addNormal({ shape, first, count, r, k, around: [x, y, z] }: { shape: GroundShape; first: number; count: number; r: number; k: number; around: number[] }) {
  const row = first + r * count
  toWay({ target: ahead, shape, from: row + ((k + count - 1) % count), to: row + ((k + 1) % count) })
  toWay({ target: aside, shape, from: first + max(r - 1, 0) * count + k, to: first + min(r + 1, rings.length - 1) * count + k })
  normal.crossVectors(aside, ahead).normalize()
  if (normal.y < 0) normal.negate()
  normal.lerp(snow.set(x, y, z), 1 - rings[r].own).normalize()
  shape.normals.push(normal.x, normal.y, normal.z)
}

function toWay({ target, shape: { positions, ways }, from, to }: { target: Vector3; shape: GroundShape; from: number; to: number }) {
  target.set(positions[to * 3] - positions[from * 3], positions[to * 3 + 1] + ways[to * 3 + 2] - positions[from * 3 + 1] - ways[from * 3 + 2], positions[to * 3 + 2] - positions[from * 3 + 2])
}

/** The square of a field that is nearest to a place, far enough from its rim to look at the ones around it */
function findSquare({ field: { left, top }, x, z }: { field: SnowField; x: number; z: number }) {
  const [column, row] = [(x - left) / pace + rim, (z - top) / pace + rim].map((value) => MathUtils.clamp(round(value), 4, wide - 5))
  return row * wide + column
}
