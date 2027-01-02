import type { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { HallPaints } from './add-hall'
import { findHallProfile } from './find-hall-profile'
import type { HallBlock, HallSide } from './railway'
import { courseHigh, spreadBrackets } from './spread-brackets'

/** Thickness of the roof */
const thick = 0.17

interface Job { parts: StreetParts; hall: Spot; angle: number; block: HallBlock; roof: NonNullable<HallBlock['roof']>; paints: HallPaints }

/** Tiled roof over a block: slopes along it, hips or gables at its ends, wooden soffits on carved brackets and gutters */
export function addHallRoof(job: Job) {
  const { parts, hall, block, roof, paints } = job
  const profile = findHallProfile(block)
  const top = Math.max(...profile.map(([, y]) => y))
  const foot = profile[0][1]
  const places = [0, 1].map((end) => profile.map(([v, y]): Point3 => [endAt({ block, roof, end, share: (y - foot) / (top - foot) }), y, v]))
  for (let i = 1; i < profile.length; i++) {
    // seen from above, the near side has the west on its right
    const [a, b, c, d] = [places[1][i - 1], places[0][i - 1], places[0][i], places[1][i]]
    addSlope({ parts, hall, corners: profile[i][1] >= profile[i - 1][1] ? [a, b, c, d] : [c, d, a, b], colour: paints.roof })
    hall.quad({ material: 'metal', corners: [b, a, d, c], colour: paints.soffit })
  }
  profile.forEach(([, y], i) => {
    if (i > 0 && i < profile.length - 1 && y > profile[i - 1][1] && y > profile[i + 1][1]) addRidge({ hall, from: places[0][i], to: places[1][i], colour: paints.ridge })
  })
  addEdge({ hall, from: places[1][0], to: places[0][0], paints, isGutter: true })
  addEdge({ hall, from: places[0][profile.length - 1], to: places[1][profile.length - 1], paints, isGutter: true })
  for (const end of [0, 1]) if (roof.ends[end] >= 0) addRoofEnd({ parts, hall, points: end === 0 ? places[0] : [...places[1]].reverse(), isGable: roof.ends[end] === 0, paints })
  for (const place of listBrackets({ block, roof })) addBracket({ ...job, ...place })
}

/** u of an end of the roof at a share of its height */
function endAt({ block: { u }, roof: { overhang, ends }, end, share }: { block: HallBlock; roof: Job['roof']; end: number; share: number }) {
  const way = end === 0 ? -1 : 1
  const back = ends[end]
  if (back < 0) return u[end] - way * back * share
  return u[end] + way * overhang - way * share * (back > 0 ? back + overhang : 0)
}

/** Sloping face; corners are the lower edge from left to right and the upper one from right to left. The tiles are drawn by their material */
function addSlope({ parts, hall, corners, colour }: { parts: StreetParts; hall: Spot; corners: Point3[]; colour: Color }) {
  const [a, b, c, d] = corners
  const wide = distance(a, b)
  const along = minus(b, a).map((value) => value / wide)
  const [left, right] = [d, c].map((point) => dot(minus(point, a), along))
  const tall = Math.hypot(...minus(d, a).map((value, i) => value - along[i] * left))
  const [p, q, r, s] = corners.map((corner) => hall.point(raised(corner, thick)))
  const builder = parts.at({ material: 'waveTile', x: p.x, z: p.z })
  builder.triangle(p, q, r, colour, [0, 0, wide, 0, right, tall])
  if (right - left > 0.01) builder.triangle(p, r, s, colour, [0, 0, right, tall, left, tall])
}

/** Hip or gable; points run from left to right when seen from outside */
function addRoofEnd({ parts, hall, points, isGable, paints }: { parts: StreetParts; hall: Spot; points: Point3[]; isGable: boolean; paints: HallPaints }) {
  if (isGable) {
    for (let i = 1; i < points.length; i++) addEdge({ hall, from: points[i - 1], to: points[i], paints, isGutter: false })
    return
  }
  const [left, right] = [points[0], points[points.length - 1]]
  const inner = points.slice(1, -1)
  const [a, b] = [inner[0], inner[inner.length - 1]]
  addSlope({ parts, hall, corners: [left, right, b, a], colour: paints.roof })
  hall.quad({ material: 'metal', corners: [right, left, a, b], colour: paints.soffit })
  addEdge({ hall, from: left, to: right, paints, isGutter: true })
  for (const [from, to] of [[left, a], [right, b]]) addRidge({ hall, from, to, colour: paints.ridge })
}

/** Bent sheet of metal over a ridge or hip */
function addRidge({ hall, from, to, colour }: { hall: Spot; from: Point3; to: Point3; colour: Color }) {
  hall.tube({ material: 'metal', path: [raised(from, thick), raised(to, thick)], radii: [0.1, 0.1], sides: 6, colour })
}

/** Dark board along an edge of the roof, from left to right when seen from outside, with a half-round gutter under the tiles */
function addEdge({ hall, from, to, paints, isGutter }: { hall: Spot; from: Point3; to: Point3; paints: HallPaints; isGutter: boolean }) {
  hall.quad({ material: 'metal', corners: [lowered(from, 0.04), lowered(to, 0.04), raised(to, thick + 0.02), raised(from, thick + 0.02)], colour: isGutter ? paints.edge : paints.verge })
  hall.quad({ material: 'metal', corners: [lowered(to, 0.04), lowered(from, 0.04), raised(from, 0.02), raised(to, 0.02)], colour: paints.soffit })
  if (!isGutter) return
  const [dx, dz] = [to[0] - from[0], to[2] - from[2]]
  const length = Math.hypot(dx, dz)
  const out: Point2 = [-dz / length, dx / length]
  hall.tube({ material: 'metal', path: [from, to].map(([u, y, v]): Point3 => [u + out[0] * 0.07, y + 0.07, v + out[1] * 0.07]), radii: [0.065, 0.065], sides: 8, colour: paints.pipe })
}

interface BracketPlace { u: number; v: number; turn: number; y: number; reach: number; slope: number }

/** Brackets along the eaves and under hips and gables, over the walls that the data describe; turn is the direction in which they stand out */
function listBrackets({ block, roof: { slope, overhang, ends } }: { block: HallBlock; roof: Job['roof'] }): BracketPlace[] {
  const { u: [west, east], v: [near, far], eaves, pitch, sides } = block
  const reach = overhang - 0.14
  const common = { y: eaves, reach, slope }
  return [
    ...bracketsOf({ side: sides.platform, length: east - west, pitch }).map((at) => ({ ...common, u: east - at, v: near, turn: Math.PI / 2 })),
    ...bracketsOf({ side: sides.town, length: east - west, pitch }).map((at) => ({ ...common, u: west + at, v: far, turn: -Math.PI / 2 })),
    ...[west, east].flatMap((u, end) => (ends[end] < 0 ? [] : bracketsOf({ side: end === 0 ? sides.west : sides.east, length: far - near, pitch }).map((at) => (end === 0 ? near + at : far - at)).map((v) => ({ ...common, u, v, turn: end === 0 ? Math.PI : 0, ...(ends[end] === 0 ? { y: heightAt({ block, v }), slope: 0 } : {}) })))),
  ]
}

function bracketsOf({ side, length, pitch }: { side?: HallSide; length: number; pitch?: number }) {
  return side && !side.isPlain ? spreadBrackets({ length, pitch, side }) : []
}

/** Underside of the roof above a place across the block */
function heightAt({ block, v }: { block: HallBlock; v: number }) {
  const profile = findHallProfile(block)
  const i = Math.max(profile.findIndex(([at]) => at >= v), 1)
  const [[v0, y0], [v1, y1]] = [profile[i - 1], profile[i]]
  return y0 + ((y1 - y0) * (v - v0)) / (v1 - v0)
}

/** Carved bracket: a board whose outline swings out from the string course to the edge of the roof */
function addBracket({ parts, hall, angle, block: { course, eaves }, paints, u, v, turn, y, reach, slope }: Job & BracketPlace) {
  const spot = new Spot({ parts, origin: hall.point([u, y - 0.02, v]), angle: angle + turn })
  const high = eaves - course - courseHigh
  const outline: Point2[] = [[0, 0], [0, -0.98], [0.05, -1], [0.11, -0.93], [0.11, -0.84], [0.17, -0.74], [0.14, -0.55], [0.17, -0.4], [0.27, -0.29], [0.42, -0.22], [0.62, -0.2], [0.72, -0.25], [0.86, -0.22], [0.94, -0.13], [1, -0.1], [1, 0]]
  spot.slab({ material: 'metal', outline: outline.map(([w, h]): Point2 => [w * reach, h * high - w * reach * slope]), from: -0.05, to: 0.05, colour: paints.bracket })
}

function minus(a: number[], b: number[]) {
  return a.map((value, i) => value - b[i])
}

function dot(a: number[], b: number[]) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function distance(a: number[], b: number[]) {
  return Math.hypot(...minus(a, b))
}

function raised([u, y, v]: Point3, by: number): Point3 {
  return [u, y + by, v]
}

function lowered(point: Point3, by: number) {
  return raised(point, -by)
}
