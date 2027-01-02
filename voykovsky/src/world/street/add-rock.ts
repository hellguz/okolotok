import { Color, MathUtils } from 'three/webgpu'
import { scatter } from '../scatter'
import type { Point3, Spot } from './spot'

/** Weathered tops under grey lichen, and split faces where the red granite shows */
const weathered = ['#5c5855', '#54504d', '#625c57'].map((colour) => new Color(colour))
const split = ['#625450', '#5a504c', '#544c49', '#695853'].map((colour) => new Color(colour))
/** From this share of upright on a face holds lichen */
const lichenFrom = 0.62
/** Metres of rock below the ground, for slopes */
const sunk = 1.3
/** Part of an edge that has worn off, as a share of half the size of the rock */
const worn = 0.045
/** The scan shows cut slabs, so every face takes its piece from inside one of them: width and height of a slab, the margin to its joints, and the largest share of the real scale */
const slab = { width: 0.6, height: 0.9, margin: 0.03, scale: 0.6 }
/** Smaller faces than this, in half sizes squared, would not be seen */
const least = 0.0004

/** Plane by its direction and its distance from the middle, in half sizes of the rock */
interface Plane { direction: Point3; reach: number }
/** middle is the place on the ground, half the half width, the height and the half depth in metres */
interface Rock { seed: number; middle: [number, number]; half: Point3; turn: number }

/** Angular rock with flat broken faces and worn edges, as what is left of a block that planes have cut */
export function addRock({ spot, rock }: { spot: Spot; rock: Rock }) {
  const main = [...listSides(rock.seed), ...listShoulders(rock.seed)]
  const planes = [...main, ...listWornEdges(main), { direction: [0, -1, 0], reach: sunk / rock.half[1] } satisfies Plane]
  planes.slice(0, -1).forEach((plane, i) => {
    const outline = planes.reduce((points, other) => (other === plane ? points : cut({ points, plane: other })), startFace(plane))
    if (outline.length > 2 && measureArea(outline) > least) addFace({ spot, rock, plane, outline, seed: rock.seed + i * 13 })
  })
}

/** Nearly upright faces around the rock */
function listSides(seed: number) {
  const count = 5 + Math.floor(scatter(seed, 1) * 3)
  return Array.from({ length: count }, (_, i): Plane => ({ direction: aim({ turn: ((i + scatter(seed, i + 2) * 0.75) / count) * Math.PI * 2, rise: scatter(seed, i + 10) * 0.34 - 0.02 }), reach: MathUtils.lerp(0.66, 0.96, scatter(seed, i + 18)) }))
}

/** The top, which dips to one side, and slanted faces below it */
function listShoulders(seed: number) {
  const top: Plane = { direction: aim({ turn: scatter(seed, 30) * 7, rise: 0.975 }), reach: 0.86 }
  const slants = Array.from({ length: 5 }, (_, i): Plane => ({ direction: aim({ turn: ((i + scatter(seed, i + 31)) / 5) * Math.PI * 2, rise: MathUtils.lerp(0.5, 0.86, scatter(seed, i + 38)) }), reach: MathUtils.lerp(0.84, 1.04, scatter(seed, i + 45)) }))
  return [top, ...slants]
}

function aim({ turn, rise }: { turn: number; rise: number }): Point3 {
  const flat = Math.sqrt(1 - rise * rise)
  return [Math.sin(turn) * flat, rise, Math.cos(turn) * flat]
}

/** A narrow plane along every edge where two faces meet */
function listWornEdges(planes: Plane[]) {
  return planes.flatMap((a, i) => planes.slice(i + 1).flatMap((b): Plane[] => {
    const sum: Point3 = [a.direction[0] + b.direction[0], a.direction[1] + b.direction[1], a.direction[2] + b.direction[2]]
    const length = Math.hypot(...sum)
    // faces that look away from each other share no edge, and those of nearly one direction a blunt one
    if (length < 1 || length > 1.96) return []
    return [{ direction: [sum[0] / length, sum[1] / length, sum[2] / length], reach: (a.reach + b.reach) / length - worn }]
  }))
}

/** A square on the plane, wider than any rock */
function startFace({ direction, reach }: Plane): Point3[] {
  const { along, up } = findAxes(direction)
  return [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([u, v]): Point3 => [direction[0] * reach + along[0] * u + up[0] * v, direction[1] * reach + along[1] * u + up[1] * v, direction[2] * reach + along[2] * u + up[2] * v])
}

/** Level axis of a plane and the one that climbs; along, up and direction are right-handed */
function findAxes([x, y, z]: Point3): { along: Point3; up: Point3 } {
  const flat = Math.hypot(x, z)
  const along: Point3 = flat > 0.001 ? [z / flat, 0, -x / flat] : [1, 0, 0]
  return { along, up: [y * along[2] - z * along[1], z * along[0] - x * along[2], x * along[1] - y * along[0]] }
}

/** What lies behind the plane */
function cut({ points, plane: { direction, reach } }: { points: Point3[]; plane: Plane }) {
  return points.flatMap((point, i): Point3[] => {
    const next = points[(i + 1) % points.length]
    const [here, there] = [dot(point, direction) - reach, dot(next, direction) - reach]
    const kept = here <= 0 ? [point] : []
    if (here <= 0 === there <= 0) return kept
    const at = here / (here - there)
    return [...kept, [MathUtils.lerp(point[0], next[0], at), MathUtils.lerp(point[1], next[1], at), MathUtils.lerp(point[2], next[2], at)]]
  })
}

function addFace({ spot, rock: { half, middle, turn }, plane: { direction }, outline, seed }: { spot: Spot; rock: Rock; plane: Plane; outline: Point3[]; seed: number }) {
  const corners = outline.map(([x, y, z]): Point3 => {
    const [u, w] = [x * half[0], z * half[2]]
    return [middle[0] + u * Math.cos(turn) + w * Math.sin(turn), y * half[1], middle[1] + w * Math.cos(turn) - u * Math.sin(turn)]
  })
  const slope: Point3 = [direction[0] / half[0], direction[1] / half[1], direction[2] / half[2]]
  const colours = slope[1] / Math.hypot(...slope) > lichenFrom ? weathered : split
  spot.facet({ material: 'plinth', corners, uv: placeOnSlab({ outline, direction, half, seed }), colour: colours[Math.floor(scatter(seed, 50) * colours.length)] })
}

/** Places of the corners inside one slab of the scan, as large as they fit */
function placeOnSlab({ outline, direction, half, seed }: { outline: Point3[]; direction: Point3; half: Point3; seed: number }) {
  const { along, up } = findAxes(direction)
  const size = Math.max(...half)
  const places = outline.map((point) => [dot(point, along) * size, dot(point, up) * size])
  const [us, vs] = [places.map(([u]) => u), places.map(([, v]) => v)]
  const [left, low] = [Math.min(...us), Math.min(...vs)]
  const { width, height, margin } = slab
  const scale = Math.min(slab.scale, (width - margin * 2) / (Math.max(...us) - left), (height - margin * 2) / (Math.max(...vs) - low))
  const [column, row] = [Math.floor(scatter(seed, 51) * 3), Math.floor(scatter(seed, 52) * 2)]
  return places.map(([u, v]): [number, number] => [column * width + margin + (u - left) * scale, row * height + margin + (v - low) * scale])
}

function measureArea(points: Point3[]) {
  const [a] = points
  return points.slice(2).reduce((area, c, i) => {
    const b = points[i + 1]
    const [p, q]: Point3[] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]]
    return area + Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]) / 2
  }, 0)
}

function dot(a: Point3, b: Point3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
